// Implementa regras de negocio de catalogo, grade (cor/numeracao) e ajuste de estoque.
// Camada: Servicos (Regras de Negocio).

const produtosRepo = require("../repositories/produtos.repository");

/**
 * Cria um erro de domínio com código HTTP associado para tradução centralizada.
 *
 * @param {string} mensagem descrição do erro
 * @param {number} statusCode status HTTP correspondente
 * @returns {Error & { statusCode: number }}
 */
function criarErroDominio(mensagem, statusCode) {
  const err = new Error(mensagem);
  err.statusCode = statusCode;
  return err;
}

/**
 * Lista produtos agrupando suas variações de cor e numeração.
 * Agrupar no serviço evita repetir linhas de produto para cada tamanho/cor na resposta JSON.
 *
 * @returns {Promise<Array<Object>>} produtos com array de variações
 * @throws {Error} se falhar a leitura no repositório
 */
async function listarCatalogoComGrade() {
  const linhas = await produtosRepo.listarProdutosComGrade();
  const mapaProdutos = new Map();

  for (const linha of linhas) {
    if (!mapaProdutos.has(linha.produto_id)) {
      mapaProdutos.set(linha.produto_id, {
        id: linha.produto_id,
        codigoSku: linha.codigo_sku,
        nome: linha.nome,
        categoria: linha.categoria,
        precoUnitario: linha.preco_unitario,
        ativo: Boolean(linha.ativo),
        variacoes: [],
      });
    }

    if (linha.variacao_id !== null && linha.variacao_id !== undefined) {
      mapaProdutos.get(linha.produto_id).variacoes.push({
        id: linha.variacao_id,
        cor: linha.cor,
        numeracao: linha.numeracao,
        estoqueAtual: linha.estoque_atual,
        estoqueMinimo: linha.estoque_minimo,
      });
    }
  }

  return Array.from(mapaProdutos.values());
}

/**
 * Cadastra um produto e, opcionalmente, sua variação inicial de grade.
 *
 * @param {{ codigoSku: string, nome: string, categoria: string, precoUnitario: number, variacaoInicial?: { cor: string, numeracao: string, estoqueAtual: number, estoqueMinimo?: number } }} dados
 * @returns {Promise<{ produtoId: number, variacaoId: number | null }>}
 * @throws {Error} 409 se SKU ou variação duplicada violar unicidade
 */
async function cadastrarProdutoComVariacao(dados) {
  const produtoId = await produtosRepo.criarProduto({
    codigoSku: dados.codigoSku.trim().toUpperCase(),
    nome: dados.nome.trim(),
    categoria: dados.categoria.trim().toLowerCase(),
    precoUnitario: Number(dados.precoUnitario),
  });

  let variacaoId = null;
  if (dados.variacaoInicial) {
    variacaoId = await produtosRepo.criarVariacao({
      produtoId,
      cor: dados.variacaoInicial.cor.trim(),
      numeracao: String(dados.variacaoInicial.numeracao).trim(),
      estoqueAtual: Number(dados.variacaoInicial.estoqueAtual),
      estoqueMinimo: Number(dados.variacaoInicial.estoqueMinimo ?? 0),
    });
  }

  return { produtoId, variacaoId };
}

/**
 * Ajusta o estoque atual e o estoque mínimo de uma variação da grade.
 * Regra de negócio: estoque atual não pode ficar negativo.
 *
 * @param {number} variacaoId ID da variação
 * @param {number} estoqueAtual novo saldo em estoque
 * @param {number} estoqueMinimo novo estoque mínimo
 * @returns {Promise<{ variacaoId: number, estoqueAtual: number, estoqueMinimo: number }>}
 * @throws {Error} 404 se variação não existir; 400 se estoque for negativo
 */
async function ajustarEstoque(variacaoId, estoqueAtual, estoqueMinimo) {
  if (estoqueAtual < 0 || estoqueMinimo < 0) {
    throw criarErroDominio("Estoque atual e estoque mínimo devem ser maiores ou iguais a zero.", 400);
  }

  const variacao = await produtosRepo.buscarVariacaoPorId(variacaoId);
  if (!variacao) {
    throw criarErroDominio("Variação de produto não encontrada.", 404);
  }

  await produtosRepo.atualizarEstoqueVariacao(variacaoId, estoqueAtual, estoqueMinimo);
  return { variacaoId, estoqueAtual, estoqueMinimo };
}

module.exports = {
  listarCatalogoComGrade,
  cadastrarProdutoComVariacao,
  ajustarEstoque,
};