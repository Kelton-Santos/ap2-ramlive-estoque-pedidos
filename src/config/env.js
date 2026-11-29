// Carrega e valida as variaveis de ambiente obrigatorias a partir do .env.
// Camada: Configuracao.

require("dotenv").config();

/**
 * Lê e valida as configurações necessárias para iniciar a aplicação.
 * Falhar logo na inicialização evita subir a API com segredo fraco ou ausente.
 *
 * @returns {{ port: number, jwtSecret: string, dbPath: string }} configuração validada
 * @throws {Error} se alguma variável obrigatória não estiver configurada
 */
function carregarConfiguracao() {
  const port = Number(process.env.PORT || 3000);
  const jwtSecret = process.env.JWT_SECRET;
  const dbPath = process.env.DB_PATH || "./data/ramlive.db";

  // Exige segredo explícito para não assinar tokens JWT com chave padrão previsível em código.
  if (!jwtSecret || jwtSecret.trim().length < 8) {
    throw new Error("Variável JWT_SECRET ausente ou muito curta no ambiente.");
  }

  if (!Number.isInteger(port) || port <= 0) {
    throw new Error("Variável PORT inválida no ambiente.");
  }

  return { port, jwtSecret, dbPath };
}

module.exports = carregarConfiguracao();