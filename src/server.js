// Inicializa o banco de dados e sobe o servidor HTTP na porta configurada.
// Camada: Entrada / Bootstrap.

const config = require("./config/env");
const { abrirBanco } = require("./config/database");
const app = require("./app");

/**
 * Garante que o esquema exista antes de aceitar requisições e inicia o listener HTTP.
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
  console.error("Falha ao iniciar servidor:", err.message);
  process.exit(1);
});