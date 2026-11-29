// Limita tentativas de login por IP para reduzir ataques de forca bruta.
// Camada: Middleware de Seguranca.

const rateLimit = require("express-rate-limit");

/**
 * Limita requisições repetidas na rota de login por IP dentro de uma janela de 15 minutos.
 * Reduz o risco de ataques automatizados de força bruta contra credenciais de vendedores e gerentes.
 */
const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    erro: "Muitas tentativas de login. Aguarde alguns minutos e tente novamente.",
  },
});

module.exports = { loginRateLimiter };