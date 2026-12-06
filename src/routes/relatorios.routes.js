// Define rotas HTTP de relatorios gerenciais restritas ao perfil de gerente.
// Camada: Rotas (HTTP). Rotas finas: autenticam, checam o papel e delegam ao servico.

const express = require("express");
const relatoriosService = require("../services/relatorios.service");
const { exigirAutenticacao } = require("../middlewares/auth.middleware");
const { exigirPapel } = require("../middlewares/role.middleware");

const router = express.Router();

// GET /api/relatorios/estoque-minimo  (papel exigido: gerente)
// Exige autenticação e papel de gerente para não expor métricas internas de estoque a perfis não autorizados.
router.get("/estoque-minimo", exigirAutenticacao, exigirPapel("gerente"), async (_req, res, next) => {
  try {
    const relatorio = await relatoriosService.gerarRelatorioEstoqueMinimo();
    return res.status(200).json(relatorio);
  } catch (err) {
    return next(err);
  }
});

// GET /api/relatorios/vendas-por-vendedor  (papel exigido: gerente)
// Faturamento por vendedor é dado sensível: vendedor comum recebe 403.
router.get("/vendas-por-vendedor", exigirAutenticacao, exigirPapel("gerente"), async (_req, res, next) => {
  try {
    const relatorio = await relatoriosService.gerarRelatorioVendasPorVendedor();
    return res.status(200).json(relatorio);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;