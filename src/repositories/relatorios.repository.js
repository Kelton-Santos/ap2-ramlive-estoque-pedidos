// Executa consultas SQL parametrizadas de estoque minimo e reposicao com JOIN.
// Camada: Dados (Repositorio).

const { abrirBanco } = require("../config/database");
const { comConexao, allDb } = require("./pedidos.repository");

/**
 * Consulta variações da grade com estoque atual abaixo ou igual ao estoque mínimo.
 * Usa INNER JOIN entre variacoes_produto e produtos para trazer SKU, nome, categoria e preço
 * e filtra apenas itens ativos no catálogo que exigem atenção de reposição.
 *
 * @returns {Promise<Array<Object>>} variações em alerta de estoque mínimo
 * @throws {Error} se falhar a consulta ao banco
 */
async function listarVariacoesAbaixoDoMinimo() {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT
         v.id AS variacao_id,
         v.produto_id,
         p.codigo_sku,
         p.nome AS produto_nome,
         p.categoria,
         p.preco_unitario,
         v.cor,
         v.numeracao,
         v.estoque_atual,
         v.estoque_minimo
       FROM variacoes_produto v
       INNER JOIN produtos p ON p.id = v.produto_id
       WHERE p.ativo = 1
         AND v.estoque_atual <= v.estoque_minimo
       ORDER BY v.estoque_atual ASC, p.nome ASC, v.cor ASC, v.numeracao ASC`,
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
 * Soma os pedidos CONFIRMADOS por vendedor (JOIN + GROUP BY), do maior para o menor valor.
 * Cancelados ficam fora: a venda foi estornada. Vendedor sem venda confirmada não aparece (INNER JOIN).
 *
 * @returns {Promise<Array<{ vendedor_id: number, vendedor_nome: string, total_pedidos_confirmados: number, valor_total_vendido: number }>>}
 * @throws {Error} se a consulta falhar
 */
function listarVendasPorVendedor() {
  return comConexao((db) =>
    allDb(
      db,
      `SELECT u.id AS vendedor_id, u.nome AS vendedor_nome,
              COUNT(p.id) AS total_pedidos_confirmados,
              ROUND(SUM(p.valor_total), 2) AS valor_total_vendido
       FROM pedidos p
       INNER JOIN usuarios u ON u.id = p.vendedor_id
       WHERE p.status = 'confirmado'
       GROUP BY u.id, u.nome
       ORDER BY valor_total_vendido DESC, u.nome ASC`
    )
  );
}

module.exports = { listarVariacoesAbaixoDoMinimo, listarVendasPorVendedor };