// Define rotas HTTP de pedidos e delega regras de estoque, estorno e IDOR ao servico.
// Camada: Rotas (HTTP).

const express = require("express");
const pedidosService = require("../services/pedidos.service");
const { exigirAutenticacao } = require("../middlewares/auth.middleware");

const router = express.Router();

/**
 * Valida estrutura, tipos e faixa dos itens enviados na criação do pedido.
 *
 * @param {*} itens
 * @returns {string|null}
 */
function validarItensPedido(itens) {
  if (!Array.isArray(itens) || itens.length === 0) {
    return "Informe ao menos um item no pedido.";
  }

  for (const item of itens) {
    if (!item || !Number.isInteger(item.variacaoId) || item.variacaoId <= 0) {
      return "Cada item deve ter variacaoId inteiro positivo.";
    }
    if (!Number.isInteger(item.quantidade) || item.quantidade <= 0) {
      return "Cada item deve ter quantidade inteira maior que zero.";
    }
  }

  return null;
}

router.get("/", exigirAutenticacao, async (req, res, next) => {
  try {
    const pedidos = await pedidosService.listarPedidosDoUsuario(req.user);
    return res.status(200).json({ pedidos });
  } catch (err) {
    return next(err);
  }
});

router.get("/:id", exigirAutenticacao, async (req, res, next) => {
  try {
    const pedidoId = Number(req.params.id);
    if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
      const err = new Error("ID de pedido inválido.");
      err.statusCode = 400;
      return next(err);
    }

    const pedido = await pedidosService.obterPedidoDetalhado(pedidoId, req.user);
    return res.status(200).json(pedido);
  } catch (err) {
    return next(err);
  }
});

router.post("/", exigirAutenticacao, async (req, res, next) => {
  try {
    const { itens } = req.body || {};
    const erroValidacao = validarItensPedido(itens);

    if (erroValidacao) {
      const err = new Error(erroValidacao);
      err.statusCode = 400;
      return next(err);
    }

    // Usa req.user.id do token JWT em vez de confiar em vendedorId enviado no corpo.
    const pedidoCriado = await pedidosService.criarPedido(req.user.id, itens);
    return res.status(201).json(pedidoCriado);
  } catch (err) {
    return next(err);
  }
});

router.post("/:id/cancelar", exigirAutenticacao, async (req, res, next) => {
  try {
    const pedidoId = Number(req.params.id);
    if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
      const err = new Error("ID de pedido inválido.");
      err.statusCode = 400;
      return next(err);
    }

    const cancelado = await pedidosService.cancelarPedido(pedidoId, req.user);
    return res.status(200).json(cancelado);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;