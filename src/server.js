 // Inicializa o banco de dados e sobe o servidor HTTP na porta configurada.
// Camada: Entrada / Bootstrap.

const config = require("./config/env");
const { abrirBanco } = require("./config/database");
const app = require("./app");

/**
 * Valida a conexão e a estrutura inicial do banco antes de aceitar requisições HTTP.
 * Falhar cedo na inicialização evita subir o servidor com o banco inacessível.
 *
 * @returns {Promise<void>}
 */
async function iniciarServidor() {
  const db = await abrirBanco();
  db.close();

  app.listen(config.port, () => {
    console.log(`Servidor Ramlive rodando em http://localhost:${config.port}`);
  });
}

iniciarServidor().catch((err) => {
  console.error("Falha ao iniciar o servidor:", err);
  process.exit(1);
});