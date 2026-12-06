// Testes do relatório de vendas por vendedor: regra de soma, ordenação e proteção por papel (HTTP).
// Camada: Testes. Rodar com: npm test

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

// Banco temporário e segredo de teste, definidos ANTES de carregar os módulos do projeto.
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "ramlive-rel-"));
process.env.DB_PATH = path.join(pasta, "rel.db");
process.env.JWT_SECRET = "segredo-de-teste-com-mais-de-oito-caracteres";

const express = require("express");
const jwt = require("jsonwebtoken");
const repo = require("../src/repositories/pedidos.repository");
const relatoriosService = require("../src/services/relatorios.service");
const relatoriosRoutes = require("../src/routes/relatorios.routes");
const { tratarErro } = require("../src/middlewares/error.middleware");

let servidor;
let base;

/** Executa um comando SQL de preparação de dados do teste. */
function sql(comando, params = []) {
  return repo.comConexao((db) => repo.runDb(db, comando, params));
}

/** Gera um token válido para o papel informado. */
function tokenDe(id, nome, papel) {
  return jwt.sign({ sub: id, nome, papel }, process.env.JWT_SECRET, { algorithm: "HS256" });
}

before(async () => {
  await sql(`INSERT INTO usuarios (id, nome, email, senha_hash, papel) VALUES
    (1, 'Ana', 'ana@teste.local', 'x', 'vendedor'),
    (2, 'Bia', 'bia@teste.local', 'x', 'vendedor'),
    (3, 'Gil', 'gil@teste.local', 'x', 'gerente')`);

  const app = express();
  app.use("/api/relatorios", relatoriosRoutes);
  app.use(tratarErro);
  await new Promise((resolve) => {
    servidor = app.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${servidor.address().port}`;
});

after(() => servidor.close());

test("sem nenhuma venda confirmada a lista vem vazia", async () => {
  const r = await relatoriosService.gerarRelatorioVendasPorVendedor();
  assert.deepEqual(r, { vendas: [] });
});

test("soma só pedidos confirmados por vendedor e ordena do maior para o menor valor", async () => {
  const inserir = (vendedorId, status, valor) =>
    sql("INSERT INTO pedidos (vendedor_id, status, valor_total) VALUES (?, ?, ?)", [vendedorId, status, valor]);

  await inserir(1, "confirmado", 100.0);
  await inserir(1, "confirmado", 50.5);
  await inserir(1, "cancelado", 999.0); // cancelado: não conta
  await inserir(2, "confirmado", 300.0);
  await inserir(2, "confirmado", 20.0);
  await inserir(3, "cancelado", 10.0); // gerente só com cancelado: nem aparece

  const { vendas } = await relatoriosService.gerarRelatorioVendasPorVendedor();

  assert.deepEqual(
    vendas.map((v) => [v.vendedorNome, v.totalPedidosConfirmados, v.valorTotalVendido]),
    [["Bia", 2, 320], ["Ana", 2, 150.5]]
  );
  assert.equal(vendas[0].vendedorId, 2);
});

test("HTTP: gerente recebe 200 com a lista, vendedor recebe 403 e sem token recebe 401", async () => {
  const get = async (headers) => {
    const r = await fetch(`${base}/api/relatorios/vendas-por-vendedor`, { headers });
    return { status: r.status, corpo: await r.json() };
  };

  const gerente = await get({ Authorization: `Bearer ${tokenDe(3, "Gil", "gerente")}` });
  assert.equal(gerente.status, 200);
  assert.equal(gerente.corpo.vendas.length, 2);

  const vendedor = await get({ Authorization: `Bearer ${tokenDe(1, "Ana", "vendedor")}` });
  assert.equal(vendedor.status, 403);

  const anonimo = await get({});
  assert.equal(anonimo.status, 401);
});