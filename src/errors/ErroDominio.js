// Erro de regra de negócio ou de validação que carrega o status HTTP correspondente.
// Camada: Transversal (usado por rotas e serviços; traduzido pelo middleware central de erros).

/**
 * Erro de domínio com status HTTP associado.
 *
 * Por que uma classe e não `new Error` + `err.statusCode` espalhado: o middleware
 * central de erros reconhece `statusCode` e responde 400/403/404/409; qualquer outro
 * erro cai em 500. Assim a regra "recusar com o status certo" fica em um só lugar.
 */
class ErroDominio extends Error {
  /**
   * @param {string} mensagem motivo da recusa, seguro para mostrar ao usuário
   * @param {number} statusCode status HTTP (400, 403, 404 ou 409)
   */
  constructor(mensagem, statusCode) {
    super(mensagem);
    this.name = "ErroDominio";
    this.statusCode = statusCode;
  }
}

module.exports = ErroDominio;