// Executa consultas SQL parametrizadas de usuarios: busca por e-mail (login) e criacao (cadastro).
// Camada: Dados (Repositorio).

const { abrirBanco } = require("../config/database");

/**
 * Busca um usuário pelo e-mail normalizado para conferência de credenciais.
 * Filtrar na consulta evita varrer a tabela na camada de serviço.
 *
 * @param {string} email e-mail do usuário
 * @returns {Promise<Object|undefined>} registro do usuário ou undefined
 * @throws {Error} se falhar a consulta ao banco
 */
async function buscarUsuarioPorEmail(email) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT id, nome, email, senha_hash, papel
       FROM usuarios
       WHERE LOWER(email) = LOWER(?)`,
      [email],
      (err, row) => {
        db.close();
        if (err) return reject(err);
        resolve(row);
      }
    );
  });
}

/**
 * Insere um novo usuário.
 *
 * A unicidade do e-mail é garantida pelo UNIQUE da tabela, e não por um SELECT prévio:
 * verificar antes e inserir depois deixaria passar dois cadastros simultâneos com o
 * mesmo e-mail. O CHECK da coluna papel também recusa papéis fora de vendedor/gerente.
 *
 * @param {{ nome: string, email: string, senhaHash: string, papel: string }} usuario
 * @returns {Promise<{ id: number }>} id do usuário criado
 * @throws {Error} SQLITE_CONSTRAINT se o e-mail já existir ou o papel for inválido
 */
async function criarUsuario({ nome, email, senhaHash, papel }) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO usuarios (nome, email, senha_hash, papel)
       VALUES (?, ?, ?, ?)`,
      [nome, email, senhaHash, papel],
      function onInsert(err) {
        const id = this && this.lastID;
        db.close();
        if (err) return reject(err);
        resolve({ id });
      }
    );
  });
}

module.exports = {
  buscarUsuarioPorEmail,
  criarUsuario,
};