// Executa todo o SQL parametrizado de pedidos e itens: JOINs, escritas e controle de transação.
// Camada: Dados (Repositório). O serviço decide as regras; aqui só se fala com o banco.

const { abrirBanco } = require("../config/database");

/**
 * Executa comando SQL parametrizado de escrita em uma conexão já aberta.
 * Parametrizar (?) evita SQL Injection: o valor nunca vira parte do texto do comando.
 *
 * @param {import("sqlite3").Database} db conexão SQLite ativa
 * @param {string} sql instrução SQL com '?'
 * @param {Array<*>} [params=[]] valores dos parâmetros
 * @returns {Promise<{ lastID: number, changes: number }>}
 * @throws {Error} se o SQLite recusar o comando (ex.: violação de CHECK/UNIQUE/FK)
 */
function runDb(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

/**
 * Executa consulta parametrizada e devolve uma linha.
 *
 * @param {import("sqlite3").Database} db conexão SQLite ativa
 * @param {string} sql consulta SQL com '?'
 * @param {Array<*>} [params=[]] valores dos parâmetros
 * @returns {Promise<Object|undefined>} a linha ou undefined se não houver
 * @throws {Error} se a consulta falhar
 */
function getDb(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

/**
 * Executa consulta parametrizada e devolve todas as linhas.
 *
 * @param {import("sqlite3").Database} db conexão SQLite ativa
 * @param {string} sql consulta SQL com '?'
 * @param {Array<*>} [params=[]] valores dos parâmetros
 * @returns {Promise<Array<Object>>}
 * @throws {Error} se a consulta falhar
 */
function allDb(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

/**
 * Abre uma conexão, executa a operação e SEMPRE fecha a conexão (inclusive em erro).
 *
 * @param {Function} operacao função assíncrona que recebe a conexão
 * @returns {Promise<*>} retorno da operação
 */
async function comConexao(operacao) {
  const db = await abrirBanco();
  try {
    return await operacao(db);
  } finally {
    db.close();
  }
}

/**
 * Executa uma operação dentro de uma transação (BEGIN IMMEDIATE / COMMIT / ROLLBACK).
 *
 * BEGIN IMMEDIATE pega o bloqueio de escrita logo no início: duas vendas simultâneas
 * do último par de tênis são serializadas, e a segunda enxerga o estoque já baixado.
 *
 * @param {Function} operacao função assíncrona que recebe a conexão `db`
 * @returns {Promise<*>} retorno da operação
 * @throws {Error} propaga o erro original após executar ROLLBACK
 */
function executarTransacao(operacao) {
  return comConexao(async (db) => {
    await runDb(db, "BEGIN IMMEDIATE TRANSACTION;");
    try {
      const resultado = await operacao(db);
      await runDb(db, "COMMIT;");
      return resultado;
    } catch (err) {
      try {
        await runDb(db, "ROLLBACK;");
      } catch (_rollbackErr) {
        // Preserva o erro original caso o rollback também falhe.
      }
      throw err;
    }
  });
}

// ---------------------------------------------------------------------------
// Consultas de leitura (abrem a própria conexão)
// ---------------------------------------------------------------------------

/**
 * Busca um pedido pelo ID com o nome do vendedor (JOIN).
 *
 * @param {number} pedidoId identificador do pedido
 * @returns {Promise<Object|undefined>} pedido e vendedor, ou undefined
 * @throws {Error} se a consulta falhar
 */
function buscarPedidoPorId(pedidoId) {
  return comConexao((db) =>
    getDb(
      db,
      `SELECT p.id, p.vendedor_id, u.nome AS vendedor_nome,
              p.status, p.valor_total, p.criado_em
       FROM pedidos p
       INNER JOIN usuarios u ON u.id = p.vendedor_id
       WHERE p.id = ?`,
      [pedidoId]
    )
  );
}

/**
 * Lista os itens de um pedido unindo variação (cor/numeração) e produto (JOIN).
 *
 * @param {number} pedidoId identificador do pedido
 * @returns {Promise<Array<Object>>} itens detalhados, com subtotal calculado
 * @throws {Error} se a consulta falhar
 */
function listarItensDoPedido(pedidoId) {
  return comConexao((db) =>
    allDb(
      db,
      `SELECT ip.id, ip.pedido_id, ip.variacao_id, ip.quantidade, ip.preco_unitario,
              (ip.quantidade * ip.preco_unitario) AS subtotal,
              v.cor, v.numeracao, pr.codigo_sku, pr.nome AS produto_nome
       FROM itens_pedido ip
       INNER JOIN variacoes_produto v ON v.id = ip.variacao_id
       INNER JOIN produtos pr ON pr.id = v.produto_id
       WHERE ip.pedido_id = ?
       ORDER BY ip.id ASC`,
      [pedidoId]
    )
  );
}

/**
 * Lista pedidos com JOIN no vendedor, opcionalmente filtrando por vendedor.
 *
 * O filtro usa `(? IS NULL OR ...)` em vez de montar o SQL por partes: assim existe
 * uma única consulta fixa, sempre parametrizada, sem concatenação.
 *
 * @param {{ vendedorId?: number }} [filtros={}] sem vendedorId lista todos
 * @returns {Promise<Array<Object>>}
 * @throws {Error} se a consulta falhar
 */
function listarPedidos({ vendedorId } = {}) {
  const filtro = typeof vendedorId === "number" ? vendedorId : null;
  return comConexao((db) =>
    allDb(
      db,
      `SELECT p.id, p.vendedor_id, u.nome AS vendedor_nome,
              p.status, p.valor_total, p.criado_em
       FROM pedidos p
       INNER JOIN usuarios u ON u.id = p.vendedor_id
       WHERE (? IS NULL OR p.vendedor_id = ?)
       ORDER BY p.id DESC`,
      [filtro, filtro]
    )
  );
}

// ---------------------------------------------------------------------------
// Operações dentro de transação (recebem a conexão `db` da transação em curso)
// ---------------------------------------------------------------------------

/**
 * Busca variação com dados do produto (JOIN) dentro da transação.
 *
 * @param {import("sqlite3").Database} db conexão da transação
 * @param {number} variacaoId id da variação
 * @returns {Promise<Object|undefined>} variação com produto_nome, preco_unitario e ativo
 * @throws {Error} se a consulta falhar
 */
function buscarVariacaoComProduto(db, variacaoId) {
  return getDb(
    db,
    `SELECT v.id, v.estoque_atual, v.cor, v.numeracao,
            p.nome AS produto_nome, p.preco_unitario, p.ativo
     FROM variacoes_produto v
     INNER JOIN produtos p ON p.id = v.produto_id
     WHERE v.id = ?`,
    [variacaoId]
  );
}

/**
 * Baixa estoque somente se houver saldo suficiente.
 *
 * Regra de negócio protegida também no SQL: o `AND estoque_atual >= ?` faz o banco
 * recusar a baixa mesmo que alguém altere o fluxo do serviço no futuro.
 *
 * @param {import("sqlite3").Database} db conexão da transação
 * @param {number} variacaoId id da variação
 * @param {number} quantidade unidades a baixar
 * @returns {Promise<boolean>} true se baixou; false se o saldo não bastava
 * @throws {Error} se o SQLite recusar o comando
 */
async function baixarEstoque(db, variacaoId, quantidade) {
  const { changes } = await runDb(
    db,
    `UPDATE variacoes_produto
     SET estoque_atual = estoque_atual - ?
     WHERE id = ? AND estoque_atual >= ?`,
    [quantidade, variacaoId, quantidade]
  );
  return changes === 1;
}

/**
 * Devolve unidades ao estoque (estorno de cancelamento).
 *
 * @param {import("sqlite3").Database} db conexão da transação
 * @param {number} variacaoId id da variação
 * @param {number} quantidade unidades a devolver
 * @returns {Promise<void>}
 * @throws {Error} se o SQLite recusar o comando
 */
async function devolverEstoque(db, variacaoId, quantidade) {
  await runDb(
    db,
    `UPDATE variacoes_produto
     SET estoque_atual = estoque_atual + ?
     WHERE id = ?`,
    [quantidade, variacaoId]
  );
}

/**
 * Insere o cabeçalho do pedido com status 'confirmado'.
 *
 * @param {import("sqlite3").Database} db conexão da transação
 * @param {number} vendedorId dono do pedido (vem do token, nunca do corpo)
 * @param {number} valorTotal total em reais
 * @returns {Promise<number>} id do pedido criado
 * @throws {Error} se violar FK ou CHECK
 */
async function inserirPedido(db, vendedorId, valorTotal) {
  const { lastID } = await runDb(
    db,
    `INSERT INTO pedidos (vendedor_id, status, valor_total)
     VALUES (?, 'confirmado', ?)`,
    [vendedorId, valorTotal]
  );
  return lastID;
}

/**
 * Insere um item do pedido, guardando o preço da época da venda.
 * O preço fica no item para o histórico não mudar se o produto for reajustado.
 *
 * @param {import("sqlite3").Database} db conexão da transação
 * @param {{ pedidoId: number, variacaoId: number, quantidade: number, precoUnitario: number }} item
 * @returns {Promise<void>}
 * @throws {Error} se violar FK ou CHECK
 */
async function inserirItemPedido(db, { pedidoId, variacaoId, quantidade, precoUnitario }) {
  await runDb(
    db,
    `INSERT INTO itens_pedido (pedido_id, variacao_id, quantidade, preco_unitario)
     VALUES (?, ?, ?, ?)`,
    [pedidoId, variacaoId, quantidade, precoUnitario]
  );
}

/**
 * Busca dados mínimos do pedido (dono e status) dentro da transação.
 *
 * @param {import("sqlite3").Database} db conexão da transação
 * @param {number} pedidoId id do pedido
 * @returns {Promise<{id: number, vendedor_id: number, status: string}|undefined>}
 * @throws {Error} se a consulta falhar
 */
function buscarPedidoBasico(db, pedidoId) {
  return getDb(db, `SELECT id, vendedor_id, status FROM pedidos WHERE id = ?`, [pedidoId]);
}

/**
 * Lista variação e quantidade dos itens de um pedido, para estornar o estoque.
 *
 * @param {import("sqlite3").Database} db conexão da transação
 * @param {number} pedidoId id do pedido
 * @returns {Promise<Array<{variacao_id: number, quantidade: number}>>}
 * @throws {Error} se a consulta falhar
 */
function listarItensParaEstorno(db, pedidoId) {
  return allDb(db, `SELECT variacao_id, quantidade FROM itens_pedido WHERE pedido_id = ?`, [pedidoId]);
}

/**
 * Marca o pedido como cancelado, apenas se ainda não estiver cancelado.
 * O `AND status <> 'cancelado'` impede estornar duas vezes mesmo em caso de corrida.
 *
 * @param {import("sqlite3").Database} db conexão da transação
 * @param {number} pedidoId id do pedido
 * @returns {Promise<boolean>} true se alterou; false se já estava cancelado
 * @throws {Error} se o SQLite recusar o comando
 */
async function marcarPedidoCancelado(db, pedidoId) {
  const { changes } = await runDb(
    db,
    `UPDATE pedidos SET status = 'cancelado' WHERE id = ? AND status <> 'cancelado'`,
    [pedidoId]
  );
  return changes === 1;
}

module.exports = {
  runDb,
  getDb,
  allDb,
  comConexao,
  executarTransacao,
  buscarPedidoPorId,
  listarItensDoPedido,
  listarPedidos,
  buscarVariacaoComProduto,
  baixarEstoque,
  devolverEstoque,
  inserirPedido,
  inserirItemPedido,
  buscarPedidoBasico,
  listarItensParaEstorno,
  marcarPedidoCancelado,
};