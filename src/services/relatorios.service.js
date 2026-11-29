// Coordena consultas de relatorios gerenciais com agregacoes e alertas de estoque.
// Camada: Servicos (Regras de Negocio).

const relatoriosRepo = require("../repositories/relatorios.repository");

/**
 * Retorna o resumo de vendas confirmadas por vendedor (agregação SUM/COUNT/GROUP BY).
 *
 * @returns {Promise<Array<Object>>}
 */
async function consultarVendasPorVendedor() {
  return relatoriosRepo.obterVendasPorVendedor();
}

/**
 * Retorna variações da grade com estoque próximo ou abaixo do mínimo.
 *
 * @param {number} [margemExtra=0]
 * @returns {Promise<Array<Object>>}
 */
async function consultarEstoqueBaixo(margemExtra = 0) {
  return relatoriosRepo.listarVariacoesEstoqueBaixo(margemExtra);
}

module.exports = {
  consultarVendasPorVendedor,
  consultarEstoqueBaixo,
};