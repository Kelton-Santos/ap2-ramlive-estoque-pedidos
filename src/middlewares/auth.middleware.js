// Verifica o token JWT no cabecalho Authorization e preenche req.user.
// Camada: Middleware de Seguranca.

const jwt = require("jsonwebtoken");
const config = require("../config/env");

/**
 * Middleware que exige token Bearer JWT válido antes de acessar rotas protegidas.
 * Centraliza a verificação de identidade para não repetir lógica em cada rota.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} _res
 * @param {import("express").NextFunction} next
 * @returns {void}
 */
function exigirAutenticacao(req, _res, next) {
  const authHeader = req.headers.authorization || "";
  const [esquema, token] = authHeader.split(" ");

  if (esquema !== "Bearer" || !token) {
    const err = new Error("Token de autenticação ausente ou mal formatado.");
    err.statusCode = 401;
    return next(err);
  }

  try {
    // Fixa o algoritmo aceito: o token só vale se foi assinado com HS256, o mesmo usado na emissão.
    const decodificado = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });

    // Garante que o payload mínimo de identidade esteja presente mesmo se o token for válido.
    if (!decodificado || !decodificado.sub || !decodificado.papel) {
      const err = new Error("Payload do token inválido.");
      err.statusCode = 401;
      return next(err);
    }

    req.user = {
      id: decodificado.sub,
      nome: decodificado.nome,
      papel: decodificado.papel,
    };
    return next();
  } catch (_jwtErr) {
    const err = new Error("Token inválido ou expirado.");
    err.statusCode = 401;
    return next(err);
  }
}

module.exports = { exigirAutenticacao };