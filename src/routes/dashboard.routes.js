// Define a rota HTTP do dashboard gerencial e delega o cálculo ao serviço.
// Camada: Rotas (HTTP). Rota fina: sem SQL e sem regra de negócio.

const express = require("express");
const dashboardService = require("../services/dashboard.service");
const { exigirAutenticacao } = require("../middlewares/auth.middleware");
const { exigirPapel } = require("../middlewares/role.middleware");

const router = express.Router();

// GET /api/relatorios/dashboard  (papel exigido: gerente)
// Defesa em duas camadas: o middleware barra o vendedor na borda HTTP e o serviço
// confere de novo, para que reaproveitar o serviço em outra rota não abra uma brecha.
router.get("/", exigirAutenticacao, exigirPapel("gerente"), async (req, res, next) => {
  try {
    // req.user vem do token JWT já validado: o papel nunca é lido do corpo ou da URL.
    const dashboard = await dashboardService.obterDashboard(req.user);
    return res.status(200).json(dashboard);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;