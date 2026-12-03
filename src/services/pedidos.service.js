// Implementa as regras de negócio de pedidos: estoque, estorno atômico e prevenção de IDOR.
// Camada: Serviços (regras de negócio). Não contém SQL: toda consulta está no repositório.

const pedidosRepo = require("../repositories/pedidos.repository");
const ErroDominio = require("../errors/ErroDominio");

/**
 * Garante que o usuário é o dono do pedido ou gerente.
 *
 * Decisão de segurança (IDOR): o id do pedido vem da URL e pode ser trocado por
 * qualquer pessoa; por isso o servidor confere o dono em toda leitura e alteração.
 *
 * @param {{ vendedor_id: number }} pedido pedido já carregado do banco
 * @param {{ id: number, papel: string }} usuario usuário vindo do token JWT
 * @param {string} mensagem texto do erro 403
 * @returns {void}
 * @throws {ErroDominio} 403 se não for dono nem gerente
 */
function exigirDonoOuGerente(pedido, usuario, mensagem) {
  if (usuario.papel !== "gerente" && pedido.vendedor_id !== usuario.id) {
    throw new ErroDominio(mensagem, 403);
  }
}

/**
 * Registra um novo pedido para o vendedor autenticado.
 *
 * Regra de negócio principal: não confirma quantidade maior que o estoque da variação.
 * Verificação, baixa de estoque e gravação do pedido ficam na MESMA transação: verificar
 * antes e gravar depois, separados, deixaria passar duas requisições simultâneas.
 *
 * @param {number} vendedorId id do vendedor (sempre vindo do token JWT, nunca do corpo)
 * @param {Array<{ variacaoId: number, quantidade: number }>} itens itens solicitados
 * @returns {Promise<{id: number, vendedorId: number, status: string, valorTotal: number, itens: Array<Object>}>}
 *          pedido criado
 * @throws {ErroDominio} 404 se a variação não existir; 409 se o produto estiver inativo
 *         ou o estoque for insuficiente
 */
async function criarPedido(vendedorId, itens) {
  // Consolida quantidades repetidas da mesma variação antes de validar o estoque:
  // dois itens de 3 unidades do mesmo par precisam ser checados como 6.
  const quantidadePorVariacao = itens.reduce((acc, item) => {
    acc.set(item.variacaoId, (acc.get(item.variacaoId) || 0) + item.quantidade);
    return acc;
  }, new Map());

  return pedidosRepo.executarTransacao(async (db) => {
    // Soma em centavos inteiros: somar reais em float acumula erro de arredondamento.
    let totalCentavos = 0;
    const itensPreparados = [];

    for (const [variacaoId, quantidade] of quantidadePorVariacao) {
      const variacao = await pedidosRepo.buscarVariacaoComProduto(db, variacaoId);

      if (!variacao) {
        throw new ErroDominio(`Variação ${variacaoId} não encontrada.`, 404);
      }
      if (!variacao.ativo) {
        throw new ErroDominio(`Produto "${variacao.produto_nome}" está inativo.`, 409);
      }

      // REGRA DE NEGÓCIO: pedido não aceita quantidade acima do estoque.
      if (variacao.estoque_atual < quantidade) {
        throw new ErroDominio(
          `Estoque insuficiente para ${variacao.produto_nome} (${variacao.cor}/${variacao.numeracao}): ` +
            `disponível ${variacao.estoque_atual}, solicitado ${quantidade}.`,
          409
        );
      }

      // Segunda barreira: o UPDATE só altera se ainda houver saldo (WHERE estoque_atual >= ?).
      const baixou = await pedidosRepo.baixarEstoque(db, variacaoId, quantidade);
      if (!baixou) {
        throw new ErroDominio("Estoque alterado durante o pedido. Tente novamente.", 409);
      }

      totalCentavos += Math.round(variacao.preco_unitario * 100) * quantidade;
      itensPreparados.push({
        variacaoId,
        quantidade,
        precoUnitario: variacao.preco_unitario,
      });
    }

    const valorTotal = totalCentavos / 100;
    const pedidoId = await pedidosRepo.inserirPedido(db, vendedorId, valorTotal);

    for (const item of itensPreparados) {
      await pedidosRepo.inserirItemPedido(db, { pedidoId, ...item });
    }

    return { id: pedidoId, vendedorId, status: "confirmado", valorTotal, itens: itensPreparados };
  });
}

/**
 * Lista pedidos respeitando o papel do usuário (IDOR).
 * Vendedor vê apenas os próprios; gerente vê todos.
 *
 * @param {{ id: number, papel: string }} usuario usuário autenticado
 * @returns {Promise<Array<Object>>} pedidos visíveis ao usuário
 */
async function listarPedidosDoUsuario(usuario) {
  if (usuario.papel === "gerente") {
    return pedidosRepo.listarPedidos();
  }
  return pedidosRepo.listarPedidos({ vendedorId: usuario.id });
}

/**
 * Busca um pedido com seus itens, conferindo a propriedade do recurso.
 *
 * @param {number} pedidoId id do pedido solicitado
 * @param {{ id: number, papel: string }} usuario usuário autenticado
 * @returns {Promise<Object>} pedido com a lista de itens
 * @throws {ErroDominio} 404 se não existir; 403 se um vendedor pedir pedido de outro
 */
async function obterPedidoDetalhado(pedidoId, usuario) {
  const pedido = await pedidosRepo.buscarPedidoPorId(pedidoId);
  if (!pedido) {
    throw new ErroDominio("Pedido não encontrado.", 404);
  }

  exigirDonoOuGerente(pedido, usuario, "Você não tem permissão para acessar este pedido.");

  const itens = await pedidosRepo.listarItensDoPedido(pedidoId);
  return { ...pedido, itens };
}

/**
 * Cancela um pedido e devolve as quantidades ao estoque na mesma transação.
 *
 * Regra de negócio: pedido já cancelado não pode ser cancelado de novo (senão o estoque
 * seria devolvido duas vezes). A devolução é atômica: se algo falhar no meio, nada muda.
 *
 * @param {number} pedidoId id do pedido a cancelar
 * @param {{ id: number, papel: string }} usuario usuário autenticado
 * @returns {Promise<{ id: number, status: string }>} pedido cancelado
 * @throws {ErroDominio} 404 se não existir; 403 se não for dono nem gerente;
 *         409 se já estiver cancelado
 */
async function cancelarPedido(pedidoId, usuario) {
  return pedidosRepo.executarTransacao(async (db) => {
    const pedido = await pedidosRepo.buscarPedidoBasico(db, pedidoId);
    if (!pedido) {
      throw new ErroDominio("Pedido não encontrado.", 404);
    }

    exigirDonoOuGerente(pedido, usuario, "Você não tem permissão para cancelar este pedido.");

    // REGRA DE NEGÓCIO: cancelar duas vezes é recusado (409).
    if (pedido.status === "cancelado") {
      throw new ErroDominio("Este pedido já está cancelado.", 409);
    }

    const itens = await pedidosRepo.listarItensParaEstorno(db, pedidoId);
    for (const item of itens) {
      await pedidosRepo.devolverEstoque(db, item.variacao_id, item.quantidade);
    }

    const alterou = await pedidosRepo.marcarPedidoCancelado(db, pedidoId);
    if (!alterou) {
      throw new ErroDominio("Este pedido já está cancelado.", 409);
    }

    return { id: pedidoId, status: "cancelado" };
  });
}

module.exports = {
  criarPedido,
  listarPedidosDoUsuario,
  obterPedidoDetalhado,
  cancelarPedido,
};