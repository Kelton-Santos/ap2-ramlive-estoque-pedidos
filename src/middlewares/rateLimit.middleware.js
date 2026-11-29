// Limita tentativas de login por IP para reduzir ataques de forca bruta.
// Camada: Middleware de Seguranca.

const rateLimit = require("express-rate-limit");

// Limite aplicado no /login para dificultar tentativas automatizadas repetidas de senha.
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