// Implementa regras de negocio de pedidos: validacao de estoque, estorno atomico e prevencao de IDOR.
// Camada: Servicos (Regras de Negocio).

const pedidosRepo = require("../repositories/pedidos.repository");

/**
 * Cria um erro de domínio associado a um status HTTP específico.
 *
 * @param {string} mensagem motivo da falha
 * @param {number} statusCode status HTTP (ex.: 400, 403, 404, 409)
 * @returns {Error & { statusCode: number }}
 */
function criarErroDominio(mensagem, statusCode) {
  const err = new Error(mensagem);
  err.statusCode = statusCode;
  return err;
}

/**
 * Registra um novo pedido para o vendedor autenticado.
 * Regra de negócio principal: não confirma quantidade maior que o estoque disponível da variação.
 * A verificação de saldo, baixa de estoque e gravação do pedido ocorrem na mesma transação
 * para evitar condição de corrida entre pedidos simultâneos.
 *
 * @param {number} vendedorId ID do vendedor autenticado (sempre vindo do token JWT)
 * @param {Array<{ variacaoId: number, quantidade: number }>} itens itens solicitados
 * @returns {Promise<Object>} pedido criado com seus itens
 * @throws {Error} 404 se variação não existir; 409 se estoque insuficiente ou produto inativo
 */
async function criarPedido(vendedorId, itens) {
  // Consolida quantidades repetidas da mesma variação antes de validar o estoque.
  const mapaQuantidades = itens.reduce((acc, item) => {
    const atual = acc.get(item.variacaoId) || 0;
    acc.set(item.variacaoId, atual + item.quantidade);
    return acc;
  }, new Map());

  return pedidosRepo.executarTransacao(async (db) => {
    let valorTotal = 0;
    const itensPreparados = [];

    for (const [variacaoId, quantidadeSolicitada] of mapaQuantidades.entries()) {
      const variacao = await pedidosRepo.getDb(
        db,
        `SELECT
           v.id,
           v.estoque_atual,
           v.cor,
           v.numeracao,
           p.nome AS produto_nome,
           p.preco_unitario,
           p.ativo
         FROM variacoes_produto v
         INNER JOIN produtos p ON p.id = v.produto_id
         WHERE v.id = ?`,
        [variacaoId]
      );

      if (!variacao) {
        throw criarErroDominio(`Variação ${variacaoId} não encontrada.`, 404);
      }

      if (!variacao.ativo) {
        throw criarErroDominio(`Produto "${variacao.produto_nome}" está inativo.`, 409);
      }

      // Regra de negócio principal verificada no servidor antes de baixar o estoque.
      if (variacao.estoque_atual < quantidadeSolicitada) {
        throw criarErroDominio(
          `Estoque insuficiente para ${variacao.produto_nome} (${variacao.cor}/${variacao.numeracao}): disponível ${variacao.estoque_atual}, solicitado ${quantidadeSolicitada}.`,
          409
        );
      }

      await pedidosRepo.runDb(
        db,
        `UPDATE variacoes_produto
         SET estoque_atual = estoque_atual - ?
         WHERE id = ?`,
        [quantidadeSolicitada, variacaoId]
      );

      const subtotal = Number((variacao.preco_unitario * quantidadeSolicitada).toFixed(2));
      valorTotal = Number((valorTotal + subtotal).toFixed(2));

      itensPreparados.push({
        variacaoId,
        quantidade: quantidadeSolicitada,
        precoUnitario: variacao.preco_unitario,
      });
    }

    const resultadoPedido = await pedidosRepo.runDb(
      db,
      `INSERT INTO pedidos (vendedor_id, status, valor_total)
       VALUES (?, 'confirmado', ?)`,
      [vendedorId, valorTotal]
    );

    const pedidoId = resultadoPedido.lastID;

    for (const item of itensPreparados) {
      await pedidosRepo.runDb(
        db,
        `INSERT INTO itens_pedido (pedido_id, variacao_id, quantidade, preco_unitario)
         VALUES (?, ?, ?, ?)`,
        [pedidoId, item.variacaoId, item.quantidade, item.precoUnitario]
      );
    }

    return {
      id: pedidoId,
      vendedorId,
      status: "confirmado",
      valorTotal,
      itens: itensPreparados,
    };
  });
}

/**
 * Lista pedidos respeitando o papel do usuário autenticado (IDOR).
 * Vendedor vê apenas os próprios pedidos; gerente visualiza todos.
 *
 * @param {{ id: number, papel: string }} usuarioAutenticado
 * @returns {Promise<Array<Object>>}
 */
async function listarPedidosDoUsuario(usuarioAutenticado) {
  if (usuarioAutenticado.papel === "gerente") {
    return pedidosRepo.listarPedidos();
  }
  return pedidosRepo.listarPedidos({ vendedorId: usuarioAutenticado.id });
}

/**
 * Busca detalhes de um pedido verificando propriedade do recurso (prevenção de IDOR).
 *
 * @param {number} pedidoId ID do pedido solicitado
 * @param {{ id: number, papel: string }} usuarioAutenticado
 * @returns {Promise<Object>} pedido com seus itens
 * @throws {Error} 404 se não existir; 403 se vendedor tentar acessar pedido de outro usuário
 */
async function obterPedidoDetalhado(pedidoId, usuarioAutenticado) {
  const pedido = await pedidosRepo.buscarPedidoPorId(pedidoId);
  if (!pedido) {
    throw criarErroDominio("Pedido não encontrado.", 404);
  }

  // Confere o dono do recurso no servidor para impedir IDOR via troca do ID na URL.
  if (usuarioAutenticado.papel !== "gerente" && pedido.vendedor_id !== usuarioAutenticado.id) {
    throw criarErroDominio("Você não tem permissão para acessar este pedido.", 403);
  }

  const itens = await pedidosRepo.listarItensDoPedido(pedidoId);
  return { ...pedido, itens };
}

/**
 * Cancela um pedido confirmado e devolve as quantidades ao estoque na mesma transação.
 * Regra de negócio: pedido já cancelado não pode ser cancelado novamente; devolução de estoque
 * é atômica para não perder saldo em caso de falha intermediária.
 *
 * @param {number} pedidoId ID do pedido a cancelar
 * @param {{ id: number, papel: string }} usuarioAutenticado
 * @returns {Promise<{ id: number, status: string }>}
 * @throws {Error} 404 se não existir; 403 se não for dono nem gerente; 409 se já cancelado
 */
async function cancelarPedido(pedidoId, usuarioAutenticado) {
  return pedidosRepo.executarTransacao(async (db) => {
    const pedido = await pedidosRepo.getDb(
      db,
      `SELECT id, vendedor_id, status
       FROM pedidos
       WHERE id = ?`,
      [pedidoId]
    );

    if (!pedido) {
      throw criarErroDominio("Pedido não encontrado.", 404);
    }

    // Impede que um vendedor cancele pedido de outro vendedor alterando apenas o ID da rota.
    if (usuarioAutenticado.papel !== "gerente" && pedido.vendedor_id !== usuarioAutenticado.id) {
      throw criarErroDominio("Você não tem permissão para cancelar este pedido.", 403);
    }

    if (pedido.status === "cancelado") {
      throw criarErroDominio("Este pedido já está cancelado.", 409);
    }

    const itens = await new Promise((resolve, reject) => {
      db.all(
        `SELECT variacao_id, quantidade
         FROM itens_pedido
         WHERE pedido_id = ?`,
        [pedidoId],
        (err, rows) => {
          if (err) return reject(err);
          resolve(rows);
        }
      );
    });

    for (const item of itens) {
      await pedidosRepo.runDb(
        db,
        `UPDATE variacoes_produto
         SET estoque_atual = estoque_atual + ?
         WHERE id = ?`,
        [item.quantidade, item.variacao_id]
      );
    }

    await pedidosRepo.runDb(
      db,
      `UPDATE pedidos
       SET status = 'cancelado'
       WHERE id = ?`,
      [pedidoId]
    );

    return { id: pedidoId, status: "cancelado" };
  });
}

module.exports = {
  criarPedido,
  listarPedidosDoUsuario,
  obterPedidoDetalhado,
  cancelarPedido,
};