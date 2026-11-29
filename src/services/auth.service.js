// Implementa autenticacao com bcrypt e geracao de token JWT.
// Camada: Servicos (Regras de Negocio).

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const config = require("../config/env");
const usuariosRepo = require("../repositories/usuarios.repository");

/**
 * Autentica o usuário por e-mail e senha e retorna o token JWT assinado.
 * Usa mensagem genérica na falha para não revelar se o e-mail existe na base.
 *
 * @param {string} email e-mail do usuário
 * @param {string} senha senha em texto puro informada no login
 * @returns {Promise<{ token: string, usuario: { id: number, nome: string, email: string, papel: string } }>}
 * @throws {Error} com status 401 se credenciais forem inválidas
 */
async function autenticarUsuario(email, senha) {
  const usuario = await usuariosRepo.buscarPorEmail(email.trim().toLowerCase());

  if (!usuario) {
    const err = new Error("Credenciais inválidas.");
    err.statusCode = 401;
    throw err;
  }

  // Compara a senha informada com o hash bcrypt salvo no banco; nunca armazena senha em texto puro.
  const senhaValida = await bcrypt.compare(senha, usuario.senha_hash);
  if (!senhaValida) {
    const err = new Error("Credenciais inválidas.");
    err.statusCode = 401;
    throw err;
  }

  const payload = {
    sub: usuario.id,
    nome: usuario.nome,
    papel: usuario.papel,
  };

  const token = jwt.sign(payload, config.jwtSecret, { expiresIn: "8h" });

  return {
    token,
    usuario: {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      papel: usuario.papel,
    },
  };
}

module.exports = {
  autenticarUsuario,
};