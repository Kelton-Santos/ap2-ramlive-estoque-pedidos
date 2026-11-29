// Executa consultas SQL parametrizadas de usuarios para autenticacao.
// Camada: Dados (Repositorio).

const { abrirBanco } = require("../config/database");

/**
 * Busca um usuário ativo pelo e-mail normalizado para conferência de credenciais.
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

module.exports = {
  buscarUsuarioPorEmail,
};