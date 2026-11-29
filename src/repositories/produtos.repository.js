// Executa consultas SQL parametrizadas de produtos e grade (cor e numeracao) com JOIN.
// Camada: Dados (Repositorio).

const { abrirBanco } = require("../config/database");

/**
 * Lista produtos com suas variações de grade (cor e numeração) via JOIN.
 * Traz variações mesmo quando o estoque atual é zero para permitir reposição ou alerta.
 *
 * @returns {Promise<Array<Object>>} linhas combinando produto e variação
 * @throws {Error} se falhar a consulta ao banco
 */
async function listarProdutosComGrade() {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT
         p.id AS produto_id,
         p.codigo_sku,
         p.nome,
         p.categoria,
         p.preco_unitario,
         p.ativo,
         v.id AS variacao_id,
         v.cor,
         v.numeracao,
         v.estoque_atual,
         v.estoque_minimo
       FROM produtos p
       LEFT JOIN variacoes_produto v ON v.produto_id = p.id
       ORDER BY p.id ASC, v.id ASC`,
      [],
      (err, rows) => {
        db.close();
        if (err) return reject(err);
        resolve(rows);
      }
    );
  });
}

/**
 * Busca um produto pelo identificador interno.
 *
 * @param {number} produtoId
 * @returns {Promise<Object|undefined>}
 */
async function buscarProdutoPorId(produtoId) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT id, codigo_sku, nome, categoria, preco_unitario, ativo
       FROM produtos
       WHERE id = ?`,
      [produtoId],
      (err, row) => {
        db.close();
        if (err) return reject(err);
        resolve(row);
      }
    );
  });
}

/**
 * Busca uma variação específica da grade junto aos dados do produto via JOIN.
 *
 * @param {number} variacaoId identificador da variação na grade
 * @returns {Promise<Object|undefined>} variação com dados do produto
 * @throws {Error} se falhar a consulta ao banco
 */
async function buscarVariacaoPorId(variacaoId) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT
         v.id AS variacao_id,
         v.produto_id,
         v.cor,
         v.numeracao,
         v.estoque_atual,
         v.estoque_minimo,
         p.codigo_sku,
         p.nome AS produto_nome,
         p.categoria,
         p.preco_unitario,
         p.ativo
       FROM variacoes_produto v
       INNER JOIN produtos p ON p.id = v.produto_id
       WHERE v.id = ?`,
      [variacaoId],
      (err, row) => {
        db.close();
        if (err) return reject(err);
        resolve(row);
      }
    );
  });
}

/**
 * Busca uma variação específica de cor e numeração de um produto.
 *
 * @param {number} produtoId
 * @param {string} cor
 * @param {string} numeracao
 * @returns {Promise<Object|undefined>}
 */
async function buscarVariacaoPorGrade(produtoId, cor, numeracao) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT id, produto_id, cor, numeracao, estoque_atual, estoque_minimo
       FROM variacoes_produto
       WHERE produto_id = ? AND LOWER(cor) = LOWER(?) AND LOWER(numeracao) = LOWER(?)`,
      [produtoId, cor, numeracao],
      (err, row) => {
        db.close();
        if (err) return reject(err);
        resolve(row);
      }
    );
  });
}

/**
 * Verifica se a variação já foi utilizada em algum item de pedido.
 *
 * @param {number} variacaoId
 * @returns {Promise<boolean>}
 */
async function variacaoPossuiPedidos(variacaoId) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT 1 AS existe
       FROM itens_pedido
       WHERE variacao_id = ?
       LIMIT 1`,
      [variacaoId],
      (err, row) => {
        db.close();
        if (err) return reject(err);
        resolve(Boolean(row));
      }
    );
  });
}

/**
 * Insere um novo produto na tabela produtos.
 *
 * @param {{ codigoSku: string, nome: string, categoria: string, precoUnitario: number }} dados
 * @returns {Promise<number>} ID do produto criado
 * @throws {Error} se violar restrição UNIQUE ou CHECK no banco
 */
async function criarProduto({ codigoSku, nome, categoria, precoUnitario }) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO produtos (codigo_sku, nome, categoria, preco_unitario, ativo)
       VALUES (?, ?, ?, ?, 1)`,
      [codigoSku, nome, categoria, precoUnitario],
      function onInsert(err) {
        db.close();
        if (err) return reject(err);
        resolve(this.lastID);
      }
    );
  });
}

/**
 * Insere uma variação de cor e numeração para um produto.
 *
 * @param {{ produtoId: number, cor: string, numeracao: string, estoqueAtual: number, estoqueMinimo: number }} dados
 * @returns {Promise<number>} ID da variação criada
 * @throws {Error} se já existir a combinação (produto_id, cor, numeracao) ou estoque for negativo
 */
async function criarVariacao({ produtoId, cor, numeracao, estoqueAtual, estoqueMinimo }) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO variacoes_produto (produto_id, cor, numeracao, estoque_atual, estoque_minimo)
       VALUES (?, ?, ?, ?, ?)`,
      [produtoId, cor, numeracao, estoqueAtual, estoqueMinimo],
      function onInsert(err) {
        db.close();
        if (err) return reject(err);
        resolve(this.lastID);
      }
    );
  });
}

/**
 * Atualiza estoque_atual e estoque_minimo de uma variação da grade.
 *
 * @param {number} variacaoId ID da variação
 * @param {number} estoqueAtual novo saldo em estoque (>= 0)
 * @param {number} estoqueMinimo novo estoque mínimo (>= 0)
 * @returns {Promise<number>} quantidade de linhas alteradas
 * @throws {Error} se violar CHECK ou ocorrer erro no banco
 */
async function atualizarEstoqueVariacao(variacaoId, estoqueAtual, estoqueMinimo) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.run(
      `UPDATE variacoes_produto
       SET estoque_atual = ?, estoque_minimo = ?
       WHERE id = ?`,
      [estoqueAtual, estoqueMinimo, variacaoId],
      function onUpdate(err) {
        db.close();
        if (err) return reject(err);
        resolve(this.changes);
      }
    );
  });
}

/**
 * Remove uma variação que ainda não possui vínculos com pedidos.
 *
 * @param {number} variacaoId
 * @returns {Promise<boolean>}
 */
async function removerVariacao(variacaoId) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.run(
      `DELETE FROM variacoes_produto WHERE id = ?`,
      [variacaoId],
      function onDelete(err) {
        db.close();
        if (err) return reject(err);
        resolve(this.changes > 0);
      }
    );
  });
}

module.exports = {
  listarProdutosComGrade,
  buscarProdutoPorId,
  buscarVariacaoPorId,
  buscarVariacaoPorGrade,
  variacaoPossuiPedidos,
  criarProduto,
  criarVariacao,
  atualizarEstoqueVariacao,
  removerVariacao,
};