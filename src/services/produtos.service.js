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
 * Adiciona uma nova combinação de cor e numeração a um produto existente.
 *
 * @param {number} produtoId
 * @param {{ cor: string, numeracao: string, estoqueAtual: number, estoqueMinimo: number }} dados
 * @returns {Promise<Object>}
 */
async function adicionarVariacaoAoProduto(produtoId, dados) {
  if (!Number.isInteger(produtoId) || produtoId <= 0) {
    throw criarErroDominio("Identificador de produto inválido.", 400);
  }

  const produto = await produtosRepo.buscarProdutoPorId(produtoId);
  if (!produto) {
    throw criarErroDominio("Produto não encontrado.", 404);
  }

  const cor = String(dados?.cor || "").trim();
  const numeracao = String(dados?.numeracao || "").trim();
  const estoqueAtual = Number(dados?.estoqueAtual);
  const estoqueMinimo = Number(dados?.estoqueMinimo ?? 1);

  if (!cor || !numeracao) {
    throw criarErroDominio("Cor e numeração são obrigatórias.", 400);
  }
  if (!Number.isInteger(estoqueAtual) || estoqueAtual < 0) {
    throw criarErroDominio("Estoque atual deve ser inteiro maior ou igual a zero.", 400);
  }
  if (!Number.isInteger(estoqueMinimo) || estoqueMinimo < 0) {
    throw criarErroDominio("Estoque mínimo deve ser inteiro maior ou igual a zero.", 400);
  }

  const duplicada = await produtosRepo.buscarVariacaoPorGrade(produtoId, cor, numeracao);
  if (duplicada) {
    throw criarErroDominio(
      "Esta combinação de cor e numeração já existe para este produto.",
      409
    );
  }

  const variacaoId = await produtosRepo.criarVariacao({
    produtoId,
    cor,
    numeracao,
    estoqueAtual,
    estoqueMinimo,
  });

  return {
    id: variacaoId,
    produtoId,
    cor,
    numeracao,
    estoqueAtual,
    estoqueMinimo,
  };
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

/**
 * Exclui uma variação do catálogo apenas se ela nunca tiver sido usada em pedidos.
 *
 * @param {number} variacaoId
 * @returns {Promise<void>}
 */
async function excluirVariacao(variacaoId) {
  if (!Number.isInteger(variacaoId) || variacaoId <= 0) {
    throw criarErroDominio("Identificador de variação inválido.", 400);
  }

  const existente = await produtosRepo.buscarVariacaoPorId(variacaoId);
  if (!existente) {
    throw criarErroDominio("Variação não encontrada.", 404);
  }

  if (await produtosRepo.variacaoPossuiPedidos(variacaoId)) {
    throw criarErroDominio(
      "Não é possível excluir uma variação que já possui histórico de pedidos.",
      409
    );
  }

  await produtosRepo.removerVariacao(variacaoId);
}

module.exports = {
  listarCatalogoComGrade,
  cadastrarProdutoComVariacao,
  adicionarVariacaoAoProduto,
  ajustarEstoque,
  excluirVariacao,
};