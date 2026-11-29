// Define rotas HTTP de produtos e variacoes de grade (cor e numeracao).
// Camada: Rotas (HTTP).

const express = require("express");
const produtosService = require("../services/produtos.service");
const { exigirAutenticacao } = require("../middlewares/auth.middleware");
const { exigirPapel } = require("../middlewares/role.middleware");

const router = express.Router();

/**
 * Valida payload de cadastro de produto e variação inicial opcional.
 * Validar na borda evita chamadas desnecessárias ao serviço com dados inválidos.
 *
 * @param {Object} body corpo da requisição HTTP
 * @returns {string|null} mensagem de erro ou null se válido
 */
function validarNovoProduto(body) {
  const { codigoSku, nome, categoria, precoUnitario, variacaoInicial } = body || {};

  if (typeof codigoSku !== "string" || codigoSku.trim().length < 2) {
    return "codigoSku obrigatório com ao menos 2 caracteres.";
  }
  if (typeof nome !== "string" || nome.trim().length < 2) {
    return "nome obrigatório com ao menos 2 caracteres.";
  }
  if (!["calcados", "confeccoes"].includes(String(categoria || "").toLowerCase())) {
    return "categoria deve ser 'calcados' ou 'confeccoes'.";
  }
  if (typeof precoUnitario !== "number" || Number.isNaN(precoUnitario) || precoUnitario <= 0) {
    return "precoUnitario deve ser um número maior que zero.";
  }

  if (variacaoInicial !== undefined) {
    const { cor, numeracao, estoqueAtual, estoqueMinimo } = variacaoInicial || {};
    if (typeof cor !== "string" || !cor.trim()) {
      return "variacaoInicial.cor é obrigatória.";
    }
    if (numeracao === undefined || numeracao === null || !String(numeracao).trim()) {
      return "variacaoInicial.numeracao é obrigatória.";
    }
    if (!Number.isInteger(estoqueAtual) || estoqueAtual < 0) {
      return "variacaoInicial.estoqueAtual deve ser inteiro maior ou igual a zero.";
    }
    if (estoqueMinimo !== undefined && (!Number.isInteger(estoqueMinimo) || estoqueMinimo < 0)) {
      return "variacaoInicial.estoqueMinimo deve ser inteiro maior ou igual a zero.";
    }
  }

  return null;
}

router.get("/", exigirAutenticacao, async (_req, res, next) => {
  try {
    const catalogo = await produtosService.listarCatalogoComGrade();
    return res.status(200).json({ produtos: catalogo });
  } catch (err) {
    return next(err);
  }
});

router.post("/", exigirAutenticacao, exigirPapel("gerente"), async (req, res, next) => {
  try {
    const erroValidacao = validarNovoProduto(req.body);
    if (erroValidacao) {
      const err = new Error(erroValidacao);
      err.statusCode = 400;
      return next(err);
    }

    const criado = await produtosService.cadastrarProdutoComVariacao(req.body);
    return res.status(201).json(criado);
  } catch (err) {
    return next(err);
  }
});

router.post("/:id/variacoes", exigirAutenticacao, exigirPapel("gerente"), async (req, res, next) => {
  try {
    const produtoId = Number(req.params.id);
    const criada = await produtosService.adicionarVariacaoAoProduto(produtoId, req.body);
    return res.status(201).json(criada);
  } catch (err) {
    return next(err);
  }
});

router.patch("/variacoes/:id/estoque", exigirAutenticacao, exigirPapel("gerente"), async (req, res, next) => {
  try {
    const variacaoId = Number(req.params.id);
    const { estoqueAtual, estoqueMinimo } = req.body || {};

    // Rejeita ID não numérico ou não inteiro na rota antes de consultar o banco.
    if (!Number.isInteger(variacaoId) || variacaoId <= 0) {
      const err = new Error("ID de variação inválido.");
      err.statusCode = 400;
      return next(err);
    }
    if (!Number.isInteger(estoqueAtual) || estoqueAtual < 0) {
      const err = new Error("estoqueAtual deve ser inteiro maior ou igual a zero.");
      err.statusCode = 400;
      return next(err);
    }
    if (!Number.isInteger(estoqueMinimo) || estoqueMinimo < 0) {
      const err = new Error("estoqueMinimo deve ser inteiro maior ou igual a zero.");
      err.statusCode = 400;
      return next(err);
    }

    const atualizado = await produtosService.ajustarEstoque(variacaoId, estoqueAtual, estoqueMinimo);
    return res.status(200).json(atualizado);
  } catch (err) {
    return next(err);
  }
});

router.delete("/variacoes/:variacaoId", exigirAutenticacao, exigirPapel("gerente"), async (req, res, next) => {
  try {
    const variacaoId = Number(req.params.variacaoId);
    await produtosService.excluirVariacao(variacaoId);
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

module.exports = router;