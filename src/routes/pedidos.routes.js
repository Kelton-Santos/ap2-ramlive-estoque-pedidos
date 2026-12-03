// Define as rotas HTTP de pedidos: valida a entrada e delega as regras ao serviço.
// Camada: Rotas (HTTP). Rotas finas: sem SQL e sem regra de negócio.

const express = require("express");
const pedidosService = require("../services/pedidos.service");
const ErroDominio = require("../errors/ErroDominio");
const { exigirAutenticacao } = require("../middlewares/auth.middleware");

const router = express.Router();

const MAX_ITENS_POR_PEDIDO = 50;
const MAX_QUANTIDADE_POR_ITEM = 1000;

/**
 * Valida estrutura, tipos e faixa dos itens enviados na criação do pedido.
 * Validar no servidor é obrigatório: a tela pode ajudar, mas qualquer cliente
 * HTTP consegue enviar um corpo malformado.
 *
 * @param {*} itens corpo recebido
 * @returns {string|null} mensagem de erro ou null se válido
 */
function validarItensPedido(itens) {
  if (!Array.isArray(itens) || itens.length === 0) {
    return "Informe ao menos um item no pedido.";
  }
  if (itens.length > MAX_ITENS_POR_PEDIDO) {
    return `O pedido aceita no máximo ${MAX_ITENS_POR_PEDIDO} itens.`;
  }

  for (const item of itens) {
    if (!item || !Number.isInteger(item.variacaoId) || item.variacaoId <= 0) {
      return "Cada item deve ter variacaoId inteiro positivo.";
    }
    if (
      !Number.isInteger(item.quantidade) ||
      item.quantidade <= 0 ||
      item.quantidade > MAX_QUANTIDADE_POR_ITEM
    ) {
      return `Cada item deve ter quantidade inteira entre 1 e ${MAX_QUANTIDADE_POR_ITEM}.`;
    }
  }
  return null;
}

/**
 * Lê e valida o parâmetro :id da URL.
 *
 * @param {import("express").Request} req requisição
 * @returns {number} id inteiro positivo
 * @throws {ErroDominio} 400 se o id não for inteiro positivo
 */
function lerPedidoId(req) {
  const pedidoId = Number(req.params.id);
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
    throw new ErroDominio("ID de pedido inválido.", 400);
  }
  return pedidoId;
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
    const pedido = await pedidosService.obterPedidoDetalhado(lerPedidoId(req), req.user);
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
      throw new ErroDominio(erroValidacao, 400);
    }

    // Usa req.user.id do token JWT: confiar em vendedorId do corpo permitiria
    // registrar vendas em nome de outro vendedor.
    const pedidoCriado = await pedidosService.criarPedido(req.user.id, itens);
    return res.status(201).json(pedidoCriado);
  } catch (err) {
    return next(err);
  }
});

router.post("/:id/cancelar", exigirAutenticacao, async (req, res, next) => {
  try {
    const cancelado = await pedidosService.cancelarPedido(lerPedidoId(req), req.user);
    return res.status(200).json(cancelado);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;  