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
  const permitidosNormalizados = papeisPermitidos.map((papel) => String(papel).toLowerCase());

  return (req, _res, next) => {
    if (!req.user || !req.user.papel) {
      const err = new Error("Usuário não autenticado.");
      err.statusCode = 401;
      return next(err);
    }

    const papelUsuario = String(req.user.papel).toLowerCase();

    // Checa no servidor o papel vindo do token autenticado para bloquear escalonamento de acesso.
    if (!permitidosNormalizados.includes(papelUsuario)) {
      const err = new Error("Acesso negado para o perfil do usuário.");
      err.statusCode = 403;
      return next(err);
    }

    return next();
  };
}

module.exports = { exigirPapel };