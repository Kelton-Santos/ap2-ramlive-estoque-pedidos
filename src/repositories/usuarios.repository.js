// Executa consultas SQL parametrizadas na tabela de usuarios.
// Camada: Dados (Repositorio).

const { abrirBanco } = require("../config/database");

/**
 * Busca um usuário ativo pelo e-mail para autenticação.
 * Consulta parametrizada evita SQL injection no campo de login.
 *
 * @param {string} email e-mail informado no login
 * @returns {Promise<{ id: number, nome: string, email: string, senha_hash: string, papel: string } | undefined>}
 * @throws {Error} se ocorrer erro na consulta ao banco
 */
async function buscarPorEmail(email) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT id, nome, email, senha_hash, papel, criado_em
       FROM usuarios
       WHERE email = ?`,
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
 * Busca dados públicos de um usuário por ID (sem expor senha_hash).
 *
 * @param {number} id identificador do usuário
 * @returns {Promise<{ id: number, nome: string, email: string, papel: string } | undefined>}
 * @throws {Error} se ocorrer erro na consulta ao banco
 */
async function buscarPorId(id) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT id, nome, email, papel, criado_em
       FROM usuarios
       WHERE id = ?`,
      [id],
      (err, row) => {
        db.close();
        if (err) return reject(err);
        resolve(row);
      }
    );
  });
}

module.exports = {
  buscarPorEmail,
  buscarPorId,
};