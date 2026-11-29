// Define rotas HTTP de autenticacao e valida entrada antes de chamar auth.service.
// Camada: Rotas (HTTP).

const express = require("express");
const authService = require("../services/auth.service");
const { loginRateLimiter } = require("../middlewares/rateLimit.middleware");

const router = express.Router();

/**
 * Valida formato básico de e-mail e presença de senha antes de autenticar.
 *
 * @param {*} email
 * @param {*} senha
 * @returns {string|null} mensagem de erro ou null se válido
 */
function validarCredenciais(email, senha) {
  if (typeof email !== "string" || !email.includes("@") || email.trim().length < 5) {
    return "Informe um e-mail válido.";
  }
  if (typeof senha !== "string" || senha.trim().length < 6) {
    return "Informe uma senha válida.";
  }
  return null;
}

router.post("/login", loginRateLimiter, async (req, res, next) => {
  try {
    const { email, senha } = req.body || {};
    const erroValidacao = validarCredenciais(email, senha);

    if (erroValidacao) {
      const err = new Error(erroValidacao);
      err.statusCode = 400;
      return next(err);
    }

    const resultado = await authService.autenticarUsuario(email, senha);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;