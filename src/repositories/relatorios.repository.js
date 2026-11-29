// Executa consultas SQL parametrizadas com JOIN e agregacoes (SUM, COUNT, GROUP BY).
// Camada: Dados (Repositorio).

const { abrirBanco } = require("../config/database");

/**
 * Agrega vendas confirmadas por vendedor usando COUNT, SUM e GROUP BY.
 * Ignora pedidos cancelados para refletir apenas faturamento válido na operação.
 *
 * @returns {Promise<Array<Object>>} resumo por vendedor
 * @throws {Error} se falhar a consulta ao banco
 */
async function obterVendasPorVendedor() {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT
         u.id AS vendedor_id,
         u.nome AS vendedor_nome,
         COUNT(p.id) AS total_pedidos_confirmados,
         COALESCE(SUM(p.valor_total), 0) AS valor_total_vendido
       FROM usuarios u
       LEFT JOIN pedidos p
         ON p.vendedor_id = u.id
        AND p.status = 'confirmado'
       WHERE u.papel = 'vendedor'
       GROUP BY u.id, u.nome
       ORDER BY valor_total_vendido DESC, u.nome ASC`,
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
 * Lista variações da grade (cor e numeração) com estoque atual igual ou abaixo do mínimo.
 * Usa JOIN entre variacoes_produto e produtos com parâmetro de margem opcional.
 *
 * @param {number} [margemExtra=0] quantidade adicional para simular alerta de reposição
 * @returns {Promise<Array<Object>>} variações em alerta de reposição
 * @throws {Error} se falhar a consulta ao banco
 */
async function listarVariacoesEstoqueBaixo(margemExtra = 0) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT
         v.id AS variacao_id,
         p.codigo_sku,
         p.nome AS produto_nome,
         p.categoria,
         v.cor,
         v.numeracao,
         v.estoque_atual,
         v.estoque_minimo
       FROM variacoes_produto v
       INNER JOIN produtos p ON p.id = v.produto_id
       WHERE p.ativo = 1
         AND v.estoque_atual <= (v.estoque_minimo + ?)
       ORDER BY v.estoque_atual ASC, p.nome ASC`,
      [margemExtra],
      (err, rows) => {
        db.close();
        if (err) return reject(err);
        resolve(rows);
      }
    );
  });
}

module.exports = {
  obterVendasPorVendedor,
  listarVariacoesEstoqueBaixo,
};