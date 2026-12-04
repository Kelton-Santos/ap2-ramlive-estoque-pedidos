// Limita tentativas de login e de cadastro por IP para reduzir forca bruta e criacao em massa.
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

/**
 * Limita a criação de contas por IP. Sem limite, um script poderia encher a tabela de
 * usuários. O teto é folgado (20 por hora) para não atrapalhar uma demonstração.
 */
const registroRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    erro: "Muitos cadastros a partir deste endereço. Tente novamente mais tarde.",
  },
});

module.exports = { loginRateLimiter, registroRateLimiter };