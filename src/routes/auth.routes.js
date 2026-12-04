// Define as rotas HTTP de autenticacao (login e cadastro) e aplica rate limit nas duas.
// Camada: Rotas (HTTP). Rotas finas: validam a entrada e delegam ao servico.

const express = require("express");
const authService = require("../services/auth.service");
const ErroDominio = require("../errors/ErroDominio");
const { loginRateLimiter, registroRateLimiter } = require("../middlewares/rateLimit.middleware");

const router = express.Router();

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LIMITE_BYTES_SENHA = 72;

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

/**
 * Valida tipo, formato e faixa dos dados de cadastro.
 * Validar no servidor é obrigatório: a tela pode ajudar, mas qualquer cliente HTTP
 * consegue enviar um corpo malformado.
 *
 * O limite de 72 bytes existe porque o bcrypt ignora o que passa disso: aceitar senhas
 * maiores daria a falsa impressão de que todos os caracteres contam.
 *
 * @param {Object} body corpo da requisição HTTP
 * @returns {string|null} mensagem de erro ou null se válido
 */
function validarDadosCadastro(body) {
  const { nome, email, senha } = body || {};

  if (typeof nome !== "string" || nome.trim().length < 2 || nome.trim().length > 80) {
    return "Nome deve ter entre 2 e 80 caracteres.";
  }
  if (typeof email !== "string" || email.trim().length > 120 || !REGEX_EMAIL.test(email.trim())) {
    return "E-mail inválido.";
  }
  if (typeof senha !== "string" || senha.length < 8 || Buffer.byteLength(senha, "utf8") > LIMITE_BYTES_SENHA) {
    return `Senha deve ter no mínimo 8 caracteres e no máximo ${LIMITE_BYTES_SENHA} bytes.`;
  }
  if (!/[A-Za-z]/.test(senha) || !/\d/.test(senha)) {
    return "A senha deve conter ao menos uma letra e um número.";
  }
  return null;
}

// Aplica rate limit antes do serviço para conter tentativas automatizadas de senha.
router.post("/login", loginRateLimiter, async (req, res, next) => {
  try {
    const erroValidacao = validarCredenciaisLogin(req.body);
    if (erroValidacao) {
      throw new ErroDominio(erroValidacao, 400);
    }

    const resultado = await authService.autenticarUsuario(req.body.email, req.body.senha);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/register: cria uma conta de vendedor (papel exigido: nenhum, rota pública).
router.post("/register", registroRateLimiter, async (req, res, next) => {
  try {
    const erroValidacao = validarDadosCadastro(req.body);
    if (erroValidacao) {
      throw new ErroDominio(erroValidacao, 400);
    }

    // Lê só nome, e-mail e senha. Qualquer outro campo do corpo (como "papel") é ignorado
    // de propósito: aceitar o corpo inteiro permitiria se cadastrar como gerente.
    const { nome, email, senha } = req.body;
    const usuario = await authService.registrarUsuario({ nome, email, senha });
    return res.status(201).json({ usuario });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;