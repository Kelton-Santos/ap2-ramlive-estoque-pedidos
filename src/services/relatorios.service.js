// Calcula indicadores gerenciais: vendas por vendedor e estoque minimo com sugestao de reposicao.
// Camada: Servicos (Regras de Negocio). Nao contem SQL: as consultas ficam no repositorio.

const relatoriosRepo = require("../repositories/relatorios.repository");

/**
 * Gera o relatório de variações em estoque crítico/mínimo com sugestão de reposição.
 * Sugere repor ao menos até o dobro do estoque mínimo quando o saldo está zerado ou abaixo do limite,
 * garantindo margem operacional para vendas da grade sem depender de cálculo no front-end.
 *
 * @returns {Promise<{ totalAlertas: number, totalZerados: number, sugestaoTotalUnidades: number, itens: Array<Object> }>}
 * @throws {Error} se falhar a leitura no repositório
 */
async function gerarRelatorioEstoqueMinimo() {
  const linhas = await relatoriosRepo.listarVariacoesAbaixoDoMinimo();

  let totalZerados = 0;
  let sugestaoTotalUnidades = 0;

  const itens = linhas.map((linha) => {
    const estoqueAtual = Number(linha.estoque_atual);
    const estoqueMinimo = Number(linha.estoque_minimo);
    const zerado = estoqueAtual === 0;

    if (zerado) {
      totalZerados += 1;
    }

    // Garante alvo mínimo de reposição: cobre o déficit até o mínimo e adiciona margem de segurança.
    const alvoReposicao = estoqueMinimo > 0 ? estoqueMinimo * 2 : 2;
    const sugestaoReposicao = Math.max(1, alvoReposicao - estoqueAtual);
    sugestaoTotalUnidades += sugestaoReposicao;

    return {
      variacaoId: linha.variacao_id,
      produtoId: linha.produto_id,
      codigoSku: linha.codigo_sku,
      produtoNome: linha.produto_nome,
      categoria: linha.categoria,
      precoUnitario: linha.preco_unitario,
      cor: linha.cor,
      numeracao: linha.numeracao,
      estoqueAtual,
      estoqueMinimo,
      zerado,
      sugestaoReposicao,
    };
  });

  return {
    totalAlertas: itens.length,
    totalZerados,
    sugestaoTotalUnidades,
    itens,
  };
}

/**
 * Gera o relatório de vendas confirmadas por vendedor, do maior para o menor valor.
 *
 * Regra de negócio: só pedidos com status 'confirmado' contam. Pedido cancelado foi
 * estornado, então somá-lo inflaria o faturamento. Vendedor sem venda confirmada não
 * aparece (a tela mostra "Nenhuma venda confirmada" quando a lista vem vazia).
 * A soma é feita no banco (GROUP BY); aqui só convertemos para o formato camelCase da API.
 *
 * @returns {Promise<{ vendas: Array<{ vendedorId: number, vendedorNome: string, totalPedidosConfirmados: number, valorTotalVendido: number }> }>}
 * @throws {Error} se falhar a leitura no repositório
 */
async function gerarRelatorioVendasPorVendedor() {
  const linhas = await relatoriosRepo.listarVendasPorVendedor();

  const vendas = linhas.map((linha) => ({
    vendedorId: linha.vendedor_id,
    vendedorNome: linha.vendedor_nome,
    totalPedidosConfirmados: linha.total_pedidos_confirmados,
    valorTotalVendido: linha.valor_total_vendido,
  }));

  return { vendas };
}

module.exports = {
  gerarRelatorioEstoqueMinimo,
  gerarRelatorioVendasPorVendedor,
};