// Implementa autenticacao de usuarios com comparacao segura de hash e emissao de JWT.
// Camada: Servicos (Regras de Negocio).

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const config = require("../config/env");
const usuariosRepo = require("../repositories/usuarios.repository");

/**
 * Cria um erro de domínio associado a um status HTTP específico.
 *
 * @param {string} mensagem descrição do erro
 * @param {number} statusCode status HTTP correspondente
 * @returns {Error & { statusCode: number }}
 */
function criarErroDominio(mensagem, statusCode) {
  const err = new Error(mensagem);
  err.statusCode = statusCode;
  return err;
}

/**
 * Autentica um usuário por e-mail e senha e retorna um token JWT assinado.
 * Usa mensagem genérica em falha de credencial para não revelar se o e-mail existe na base.
 *
 * @param {string} email e-mail informado no login
 * @param {string} senha senha em texto puro enviada na requisição
 * @returns {Promise<{ token: string, usuario: { id: number, nome: string, email: string, papel: string } }>}
 * @throws {Error} 400 se campos estiverem inválidos; 401 se credenciais forem inválidas
 */
async function autenticarUsuario(email, senha) {
  const emailLimpo = String(email || "").trim().toLowerCase();
  const senhaTexto = typeof senha === "string" ? senha : "";

  if (!emailLimpo || !senhaTexto) {
    throw criarErroDominio("E-mail e senha são obrigatórios.", 400);
  }

  const usuario = await usuariosRepo.buscarUsuarioPorEmail(emailLimpo);
  if (!usuario) {
    throw criarErroDominio("Credenciais inválidas.", 401);
  }

  // bcrypt.compare protege contra comparação de tempo linear e valida o hash armazenado.
  const senhaValida = await bcrypt.compare(senhaTexto, usuario.senha_hash);
  if (!senhaValida) {
    throw criarErroDominio("Credenciais inválidas.", 401);
  }

  // Inclui sub e papel no payload para exigirAutenticacao e exigirPapel decidirem sem nova consulta.
  const token = jwt.sign(
    {
      sub: usuario.id,
      nome: usuario.nome,
      papel: usuario.papel,
    },
    config.jwtSecret,
    { expiresIn: "8h" }
  );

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