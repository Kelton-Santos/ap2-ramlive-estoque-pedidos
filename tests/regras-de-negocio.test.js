// Testes das regras de pedidos e do dashboard, executados contra um SQLite temporário.
// Camada: Testes. Rodar com: npm test   (script "test": "node --test")

const { test, before } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

// Banco temporário: o teste nunca toca o banco de desenvolvimento.
// As variáveis precisam existir ANTES de carregar os módulos (config/env lê no require).
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "ramlive-test-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.JWT_SECRET = "segredo-de-teste-com-mais-de-oito-caracteres";

const repo = require("../src/repositories/pedidos.repository");
const pedidosService = require("../src/services/pedidos.service");
const dashboardService = require("../src/services/dashboard.service");

const ANA = { id: 1, papel: "vendedor" };
const BIA = { id: 2, papel: "vendedor" };
const GIL = { id: 3, papel: "gerente" };

/** Executa um comando SQL de preparação de dados do teste. */
function sql(comando, params = []) {
  return repo.comConexao((db) => repo.runDb(db, comando, params));
}

/** Lê o estoque atual de uma variação. */
async function estoqueDe(variacaoId) {
  const linha = await repo.comConexao((db) =>
    repo.getDb(db, "SELECT estoque_atual AS e FROM variacoes_produto WHERE id = ?", [variacaoId])
  );
  return linha.e;
}

before(async () => {
  await sql(`INSERT INTO usuarios (id, nome, email, senha_hash, papel) VALUES
    (1, 'Ana', 'ana@teste.local', 'x', 'vendedor'),
    (2, 'Bia', 'bia@teste.local', 'x', 'vendedor'),
    (3, 'Gil', 'gil@teste.local', 'x', 'gerente')`);
  await sql(`INSERT INTO produtos (id, codigo_sku, nome, categoria, preco_unitario, ativo) VALUES
    (1, 'T-1', 'Tenis', 'calcados', 249.90, 1),
    (2, 'T-2', 'Modelo antigo', 'calcados', 99.90, 0)`);
  await sql(`INSERT INTO variacoes_produto (id, produto_id, cor, numeracao, estoque_atual, estoque_minimo) VALUES
    (1, 1, 'Preto', '40', 1, 0),
    (2, 1, 'Branco', '39', 10, 2),
    (3, 1, 'Azul', '38', 2, 2),
    (4, 1, 'Rosa', '37', 0, 1),
    (5, 2, 'Cinza', '36', 0, 5)`);
});

// ---------------------------------------------------------------------------
// Pedidos
// ---------------------------------------------------------------------------

let pedidoDaCorrida;

test("duas vendas simultâneas do último par: uma passa e a outra recebe 409", async () => {
  const resultados = await Promise.allSettled([
    pedidosService.criarPedido(ANA.id, [{ variacaoId: 1, quantidade: 1 }]),
    pedidosService.criarPedido(BIA.id, [{ variacaoId: 1, quantidade: 1 }]),
  ]);
  const aceitas = resultados.filter((r) => r.status === "fulfilled");
  const recusadas = resultados.filter((r) => r.status === "rejected");

  assert.equal(aceitas.length, 1);
  assert.equal(recusadas.length, 1);
  assert.equal(recusadas[0].reason.statusCode, 409);
  assert.equal(await estoqueDe(1), 0, "estoque nunca fica negativo");

  pedidoDaCorrida = aceitas[0].value;
});

test("IDOR: vendedor não lê nem cancela pedido de outro vendedor (403)", async () => {
  const dono = pedidoDaCorrida.vendedorId === ANA.id ? ANA : BIA;
  const outro = dono === ANA ? BIA : ANA;

  await assert.rejects(pedidosService.obterPedidoDetalhado(pedidoDaCorrida.id, outro), { statusCode: 403 });
  await assert.rejects(pedidosService.cancelarPedido(pedidoDaCorrida.id, outro), { statusCode: 403 });

  const visiveis = await pedidosService.listarPedidosDoUsuario(outro);
  assert.ok(visiveis.every((p) => p.vendedor_id === outro.id), "lista só os próprios pedidos");
  assert.equal((await pedidosService.listarPedidosDoUsuario(GIL)).length, 1, "gerente vê todos");
});

test("cancelar estorna o estoque e cancelar de novo dá 409 sem estornar duas vezes", async () => {
  const dono = pedidoDaCorrida.vendedorId === ANA.id ? ANA : BIA;

  await pedidosService.cancelarPedido(pedidoDaCorrida.id, dono);
  assert.equal(await estoqueDe(1), 1);

  await assert.rejects(pedidosService.cancelarPedido(pedidoDaCorrida.id, dono), { statusCode: 409 });
  assert.equal(await estoqueDe(1), 1, "sem estorno duplicado");
});

test("itens repetidos da mesma variação são consolidados e o total é exato", async () => {
  const pedido = await pedidosService.criarPedido(ANA.id, [
    { variacaoId: 2, quantidade: 1 },
    { variacaoId: 2, quantidade: 2 },
  ]);
  assert.equal(pedido.itens.length, 1);
  assert.equal(pedido.itens[0].quantidade, 3);
  assert.equal(pedido.valorTotal, 749.7);
});

test("variação inexistente devolve 404 e quantidade acima do estoque devolve 409", async () => {
  await assert.rejects(pedidosService.criarPedido(ANA.id, [{ variacaoId: 99, quantidade: 1 }]), { statusCode: 404 });
  await assert.rejects(pedidosService.criarPedido(ANA.id, [{ variacaoId: 3, quantidade: 5 }]), { statusCode: 409 });
});

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

test("dashboard: vendedor é barrado (403)", async () => {
  await assert.rejects(dashboardService.obterDashboard(ANA), { statusCode: 403 });
});

test("dashboard sem vendas: zeros, ticket médio 0 e série com 7 dias", async () => {
  await sql("DELETE FROM itens_pedido");
  await sql("DELETE FROM pedidos");

  const d = await dashboardService.obterDashboard(GIL);
  assert.equal(d.hoje.pedidos, 0);
  assert.equal(d.hoje.vendas, 0);
  assert.equal(d.hoje.ticketMedio, 0, "não divide por zero");
  assert.equal(d.ultimos7Dias.length, 7);
  assert.ok(d.ultimos7Dias.every((x) => x.total === 0 && x.pedidos === 0));
  assert.deepEqual(d.topVendedores, []);
});

test("dashboard com vendas: totais, ticket médio, ranking, série e alertas corretos", async () => {
  // Estoques controlados: só as variações 3 e 4 (produto ativo) estão em alerta.
  await sql("UPDATE variacoes_produto SET estoque_atual = 5, estoque_minimo = 0 WHERE id IN (1, 2)");
  await sql("UPDATE variacoes_produto SET estoque_atual = 2, estoque_minimo = 2 WHERE id = 3");
  await sql("UPDATE variacoes_produto SET estoque_atual = 0, estoque_minimo = 1 WHERE id = 4");

  const inserir = (vendedorId, status, valor, quando) =>
    sql(
      `INSERT INTO pedidos (vendedor_id, status, valor_total, criado_em) VALUES (?, ?, ?, ${quando})`,
      [vendedorId, status, valor]
    );

  await inserir(1, "confirmado", 100.0, "datetime('now')");
  await inserir(1, "confirmado", 50.5, "datetime('now')");
  await inserir(1, "cancelado", 999.0, "datetime('now')"); // cancelado: fora de tudo
  await inserir(1, "confirmado", 200.0, "datetime('now', '-2 days')");
  await inserir(1, "confirmado", 5000.0, "datetime('now', '-10 days')"); // fora da janela
  // 23h30 LOCAL de hoje (guardado em UTC): precisa contar como hoje, não como amanhã.
  await inserir(2, "confirmado", 30.0, "datetime(date('now', 'localtime') || ' 23:30:00', 'utc')");
  await inserir(2, "confirmado", 70.0, "datetime('now', '-1 days')");

  const d = await dashboardService.obterDashboard(GIL);

  assert.equal(d.hoje.vendas, 180.5);
  assert.equal(d.hoje.pedidos, 3);
  assert.equal(d.hoje.cancelados, 1);
  assert.equal(d.hoje.vendedoresAtivos, 2);
  assert.equal(d.hoje.ticketMedio, 60.17);

  assert.equal(d.variacoesEmAlerta, 2, "ignora produto inativo");

  assert.deepEqual(
    d.topVendedores.map((v) => [v.nome, v.totalVendido, v.pedidos]),
    [["Ana", 350.5, 3], ["Bia", 100, 2]]
  );

  assert.equal(d.ultimos7Dias.length, 7);
  const totais = d.ultimos7Dias.map((x) => x.total);
  assert.deepEqual(totais.slice(-3), [200, 70, 180.5]);
  assert.equal(d.totalSemana, 450.5);
});
