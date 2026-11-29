// Define rotas HTTP de relatorios gerenciais restritas ao perfil de gerente.
// Camada: Rotas (HTTP).

const express = require("express");
const relatoriosService = require("../services/relatorios.service");
const { exigirAutenticacao } = require("../middlewares/auth.middleware");
const { exigirPapel } = require("../middlewares/role.middleware");

const router = express.Router();

// Exige autenticação e papel de gerente para não expor métricas internas de estoque a perfis não autorizados.
router.get("/estoque-minimo", exigirAutenticacao, exigirPapel("gerente"), async (_req, res, next) => {
  try {
    const relatorio = await relatoriosService.gerarRelatorioEstoqueMinimo();
    return res.status(200).json(relatorio);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
module.exports = router;