// Define rotas HTTP de autenticacao e aplica rate limit na entrada de login.
// Camada: Rotas (HTTP).

const express = require("express");
const authService = require("../services/auth.service");
const { loginRateLimiter } = require("../middlewares/rateLimit.middleware");

const router = express.Router();

/**
 * Valida o corpo mínimo da requisição de login antes de consultar o banco.
 *
 * @param {Object} body corpo da requisição HTTP
 * @returns {string|null} mensagem de erro ou null se válido
 */
function validarCredenciaisLogin(body) {
  const { email, senha } = body || {};

  if (typeof email !== "string" || !email.trim()) {
    return "E-mail é obrigatório.";
  }
  if (typeof senha !== "string" || !senha) {
    return "Senha é obrigatória.";
  }

  return null;
}

// Aplica rate limit antes do serviço para conter tentativas automatizadas de senha.
router.post("/login", loginRateLimiter, async (req, res, next) => {
  try {
    const erroValidacao = validarCredenciaisLogin(req.body);
    if (erroValidacao) {
      const err = new Error(erroValidacao);
      err.statusCode = 400;
      return next(err);
    }

    const resultado = await authService.autenticarUsuario(req.body.email, req.body.senha);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;