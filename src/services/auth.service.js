// Implementa autenticacao e cadastro de usuarios: hash bcrypt, emissao de JWT e papel padrao.
// Camada: Servicos (Regras de Negocio). Nao contem SQL: o acesso ao banco fica no repositorio.

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const config = require("../config/env");
const usuariosRepo = require("../repositories/usuarios.repository");
const ErroDominio = require("../errors/ErroDominio");

const SALT_ROUNDS = 10;

// Todo cadastro público nasce como vendedor. Gerente só entra pelo seed (ou por um gerente
// já existente no futuro): se o papel viesse do corpo da requisição, qualquer pessoa
// criaria uma conta de gerente (escalonamento de privilégio).
const PAPEL_PADRAO_CADASTRO = "vendedor";

// Hash descartável usado quando o e-mail não existe: o bcrypt.compare roda do mesmo jeito,
// então o tempo de resposta não revela se o e-mail está cadastrado.
const HASH_FALSO = bcrypt.hashSync("senha-que-nunca-sera-valida", SALT_ROUNDS);

/**
 * Autentica um usuário por e-mail e senha e retorna um token JWT assinado.
 * Usa mensagem genérica em falha de credencial para não revelar se o e-mail existe na base.
 *
 * @param {string} email e-mail informado no login
 * @param {string} senha senha em texto puro enviada na requisição
 * @returns {Promise<{ token: string, usuario: { id: number, nome: string, email: string, papel: string } }>}
 * @throws {ErroDominio} 400 se campos estiverem vazios; 401 se as credenciais forem inválidas
 */
async function autenticarUsuario(email, senha) {
  const emailLimpo = String(email || "").trim().toLowerCase();
  const senhaTexto = typeof senha === "string" ? senha : "";

  if (!emailLimpo || !senhaTexto) {
    throw new ErroDominio("E-mail e senha são obrigatórios.", 400);
  }

  const usuario = await usuariosRepo.buscarUsuarioPorEmail(emailLimpo);

  // Sempre compara (com hash falso se o usuário não existe) para igualar o tempo de resposta.
  const senhaValida = await bcrypt.compare(senhaTexto, usuario ? usuario.senha_hash : HASH_FALSO);
  if (!usuario || !senhaValida) {
    throw new ErroDominio("Credenciais inválidas.", 401);
  }

  // Inclui sub e papel no payload para exigirAutenticacao e exigirPapel decidirem sem nova
  // consulta. O algoritmo é fixado em HS256 (e conferido na verificação) para o token não
  // poder ser aceito com outro algoritmo.
  const token = jwt.sign(
    { sub: usuario.id, nome: usuario.nome, papel: usuario.papel },
    config.jwtSecret,
    { algorithm: "HS256", expiresIn: "8h" }
  );

  return {
    token,
    usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel },
  };
}

/**
 * Cadastra um novo usuário com o papel padrão (vendedor) e senha em hash bcrypt.
 *
 * Regra de negócio: o e-mail é único. A garantia vem do UNIQUE no banco (vale mesmo com
 * duas requisições simultâneas); aqui só traduzimos a violação em 409.
 * Segurança: a senha nunca é gravada em texto puro e nunca volta na resposta.
 *
 * @param {{ nome: string, email: string, senha: string }} dados já validados pela rota
 *        (o papel NÃO faz parte da entrada, de propósito)
 * @returns {Promise<{ id: number, nome: string, email: string, papel: string }>} usuário criado
 * @throws {ErroDominio} 409 se o e-mail já estiver cadastrado
 */
async function registrarUsuario({ nome, email, senha }) {
  const nomeLimpo = nome.trim();
  const emailLimpo = email.trim().toLowerCase();
  const senhaHash = await bcrypt.hash(senha, SALT_ROUNDS);

  try {
    const { id } = await usuariosRepo.criarUsuario({
      nome: nomeLimpo,
      email: emailLimpo,
      senhaHash,
      papel: PAPEL_PADRAO_CADASTRO,
    });
    return { id, nome: nomeLimpo, email: emailLimpo, papel: PAPEL_PADRAO_CADASTRO };
  } catch (err) {
    if (err.code === "SQLITE_CONSTRAINT" && String(err.message).includes("UNIQUE")) {
      throw new ErroDominio("Já existe um usuário cadastrado com este e-mail.", 409);
    }
    throw err;
  }
}

module.exports = {
  autenticarUsuario,
  registrarUsuario,
};