// Trata erros de forma centralizada e converte falhas de dominio/SQL em respostas HTTP claras.
// Camada: Middleware de Erro.

/**
 * Middleware final de erro do Express.
 * Evita vazar stack trace ou detalhes internos do banco para o cliente.
 *
 * @param {Error & { statusCode?: number, code?: string }} err
 * @param {import("express").Request} _req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} _next
 * @returns {void}
 */
function tratarErro(err, _req, res, _next) {
  let status = err.statusCode || 500;
  let mensagem = err.message || "Erro interno do servidor.";

  // Traduz restrições do SQLite (UNIQUE, CHECK e FOREIGN KEY) em status HTTP semânticos.
  if (err.code === "SQLITE_CONSTRAINT") {
    if (err.message.includes("UNIQUE")) {
      status = 409;
      mensagem = "Registro duplicado: violação de restrição de unicidade.";
    } else if (err.message.includes("FOREIGN KEY")) {
      status = 409;
      mensagem = "Operação bloqueada por vínculo com outro registro.";
    } else if (err.message.includes("CHECK")) {
      status = 400;
      mensagem = "Dados inválidos: violação de restrição do banco.";
    }
  }

  // Oculta mensagens internas em falhas 500 para não expor detalhes de infraestrutura.
  if (status >= 500) {
    console.error("[ERRO INTERNO]", err);
    mensagem = "Erro interno do servidor.";
  }

  res.status(status).json({ erro: mensagem });
}

module.exports = { tratarErro };