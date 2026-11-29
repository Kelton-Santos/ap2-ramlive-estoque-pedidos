// Executa consultas SQL parametrizadas, transacoes e JOINs de pedidos e itens.
// Camada: Dados (Repositorio).

const { abrirBanco } = require("../config/database");

/**
 * Executa comando SQL parametrizado de escrita em uma conexão já aberta.
 *
 * @param {import("sqlite3").Database} db conexão SQLite ativa
 * @param {string} sql instrução SQL parametrizada com '?'
 * @param {Array<*>} [params=[]] valores dos parâmetros
 * @returns {Promise<{ lastID: number, changes: number }>}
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
 * Executa consulta SQL parametrizada retornando uma linha em uma conexão já aberta.
 *
 * @param {import("sqlite3").Database} db conexão SQLite ativa
 * @param {string} sql consulta SQL parametrizada com '?'
 * @param {Array<*>} [params=[]] valores dos parâmetros
 * @returns {Promise<Object|undefined>}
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
 * Executa uma função callback dentro de uma transação SQLite (BEGIN / COMMIT / ROLLBACK).
 * Agrupar leitura de saldo, baixa de estoque e criação do pedido evita inconsistência parcial.
 *
 * @param {Function} operacao função assíncrona recebendo a conexão `db`
 * @returns {Promise<*>} retorno da operação
 * @throws {Error} propaga erro após executar ROLLBACK
 */
async function executarTransacao(operacao) {
  const db = await abrirBanco();
  try {
    await runDb(db, "BEGIN IMMEDIATE TRANSACTION;");
    const resultado = await operacao(db);
    await runDb(db, "COMMIT;");
    return resultado;
  } catch (err) {
    try {
      await runDb(db, "ROLLBACK;");
    } catch (_rollbackErr) {
      // Preserva o erro original da operação caso o rollback também falhe.
    }
    throw err;
  } finally {
    db.close();
  }
}

/**
 * Busca um pedido pelo ID com dados do vendedor via JOIN.
 *
 * @param {number} pedidoId identificador do pedido
 * @returns {Promise<Object|undefined>} dados do pedido e do vendedor
 * @throws {Error} se falhar a consulta ao banco
 */
async function buscarPedidoPorId(pedidoId) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT
         p.id,
         p.vendedor_id,
         u.nome AS vendedor_nome,
         p.status,
         p.valor_total,
         p.criado_em
       FROM pedidos p
       INNER JOIN usuarios u ON u.id = p.vendedor_id
       WHERE p.id = ?`,
      [pedidoId],
      (err, row) => {
        db.close();
        if (err) return reject(err);
        resolve(row);
      }
    );
  });
}

/**
 * Lista os itens de um pedido unindo variação (cor/numeração) e produto via JOIN.
 *
 * @param {number} pedidoId identificador do pedido
 * @returns {Promise<Array<Object>>} itens detalhados do pedido
 * @throws {Error} se falhar a consulta ao banco
 */
async function listarItensDoPedido(pedidoId) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT
         ip.id,
         ip.pedido_id,
         ip.variacao_id,
         ip.quantidade,
         ip.preco_unitario,
         (ip.quantidade * ip.preco_unitario) AS subtotal,
         v.cor,
         v.numeracao,
         pr.codigo_sku,
         pr.nome AS produto_nome
       FROM itens_pedido ip
       INNER JOIN variacoes_produto v ON v.id = ip.variacao_id
       INNER JOIN produtos pr ON pr.id = v.produto_id
       WHERE ip.pedido_id = ?
       ORDER BY ip.id ASC`,
      [pedidoId],
      (err, rows) => {
        db.close();
        if (err) return reject(err);
        resolve(rows);
      }
    );
  });
}

/**
 * Lista pedidos (filtrando por vendedor quando vendedorId é informado) com JOIN no vendedor.
 *
 * @param {{ vendedorId?: number }} [filtros={}]
 * @returns {Promise<Array<Object>>} lista de pedidos
 * @throws {Error} se falhar a consulta ao banco
 */
async function listarPedidos({ vendedorId } = {}) {
  const db = await abrirBanco();
  const temFiltroVendedor = typeof vendedorId === "number";
  const sql = temFiltroVendedor
    ? `SELECT
         p.id,
         p.vendedor_id,
         u.nome AS vendedor_nome,
         p.status,
         p.valor_total,
         p.criado_em
       FROM pedidos p
       INNER JOIN usuarios u ON u.id = p.vendedor_id
       WHERE p.vendedor_id = ?
       ORDER BY p.id DESC`
    : `SELECT
         p.id,
         p.vendedor_id,
         u.nome AS vendedor_nome,
         p.status,
         p.valor_total,
         p.criado_em
       FROM pedidos p
       INNER JOIN usuarios u ON u.id = p.vendedor_id
       ORDER BY p.id DESC`;
  const params = temFiltroVendedor ? [vendedorId] : [];

  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      db.close();
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

module.exports = {
  runDb,
  getDb,
  executarTransacao,
  buscarPedidoPorId,
  listarItensDoPedido,
  listarPedidos,
};