// Restringe o acesso a rotas de acordo com os papeis permitidos no token JWT.
// Camada: Middleware de Autorizacao.

/**
 * Cria um middleware que exige que req.user.papel esteja na lista de papéis autorizados.
 * Impede que um perfil com menos privilégios (ex.: vendedor) acesse ações de gerente.
 *
 * @param {...string} papeisPermitidos papéis autorizados para a rota
 * @returns {Function} middleware Express
 */
function exigirPapel(...papeisPermitidos) {
  return (req, _res, next) => {
    if (!req.user || !req.user.papel) {
      const err = new Error("Usuário não autenticado.");
      err.statusCode = 401;
      return next(err);
    }

    if (!papeisPermitidos.includes(req.user.papel)) {
      const err = new Error("Acesso negado para o perfil do usuário.");
      err.statusCode = 403;
      return next(err);
    }

    return next();
  };
}

module.exports = { exigirPapel };