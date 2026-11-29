// Define rotas HTTP de relatorios gerenciais com agregacoes e alertas de estoque.
// Camada: Rotas (HTTP).

const express = require("express");
const relatoriosService = require("../services/relatorios.service");
const { exigirAutenticacao } = require("../middlewares/auth.middleware");
const { exigirPapel } = require("../middlewares/role.middleware");

const router = express.Router();

router.get("/vendas-por-vendedor", exigirAutenticacao, exigirPapel("gerente"), async (_req, res, next) => {
  try {
    const resumo = await relatoriosService.consultarVendasPorVendedor();
    return res.status(200).json({ vendas: resumo });
  } catch (err) {
    return next(err);
  }
});

router.get("/estoque-baixo", exigirAutenticacao, exigirPapel("gerente"), async (req, res, next) => {
  try {
    const margemRaw = req.query.margem === undefined ? 0 : Number(req.query.margem);
    if (!Number.isInteger(margemRaw) || margemRaw < 0) {
      const err = new Error("Parâmetro margem deve ser um inteiro maior ou igual a zero.");
      err.statusCode = 400;
      return next(err);
    }

    const itens = await relatoriosService.consultarEstoqueBaixo(margemRaw);
    return res.status(200).json({ itens });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;