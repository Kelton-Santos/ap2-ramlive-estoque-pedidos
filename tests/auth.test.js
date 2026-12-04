// Testes HTTP de cadastro e login: sobem as rotas de auth de verdade e chamam via fetch.
// Camada: Testes. Rodar com: npm test

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

// Banco temporário e segredo de teste, definidos ANTES de carregar os módulos do projeto.
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "ramlive-auth-"));
process.env.DB_PATH = path.join(pasta, "auth.db");
process.env.JWT_SECRET = "segredo-de-teste-com-mais-de-oito-caracteres";

const express = require("express");
const jwt = require("jsonwebtoken");
const authRoutes = require("../src/routes/auth.routes");
const { tratarErro } = require("../src/middlewares/error.middleware");
const usuariosRepo = require("../src/repositories/usuarios.repository");

let servidor;
let base;

before(async () => {
  // Mini-app só com as rotas de auth e o tratador de erros real do projeto.
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoutes);
  app.use(tratarErro);
  await new Promise((resolve) => {
    servidor = app.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${servidor.address().port}`;
});

after(() => servidor.close());

/** Envia um POST JSON e devolve status + corpo já convertido. */
async function enviar(caminho, corpo) {
  const resposta = await fetch(`${base}${caminho}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });
  return { status: resposta.status, corpo: await resposta.json() };
}

const NOVO = { nome: "Maria Teste", email: "maria@teste.local", senha: "Senha1234" };

test("cadastro válido: 201, papel vendedor e nenhuma senha na resposta", async () => {
  const r = await enviar("/api/auth/register", NOVO);
  assert.equal(r.status, 201);
  assert.equal(r.corpo.usuario.papel, "vendedor");
  assert.equal(r.corpo.usuario.email, "maria@teste.local");
  assert.equal(r.corpo.usuario.senha, undefined);
  assert.equal(r.corpo.usuario.senha_hash, undefined);
});

test("a senha fica guardada em hash bcrypt, nunca em texto puro", async () => {
  const usuario = await usuariosRepo.buscarUsuarioPorEmail("maria@teste.local");
  assert.notEqual(usuario.senha_hash, NOVO.senha);
  assert.match(usuario.senha_hash, /^\$2[aby]\$/);
});

test("quem tenta se cadastrar como gerente no corpo continua vendedor", async () => {
  const r = await enviar("/api/auth/register", {
    nome: "Intruso Esperto",
    email: "intruso@teste.local",
    senha: "Senha1234",
    papel: "gerente",
  });
  assert.equal(r.status, 201);
  assert.equal(r.corpo.usuario.papel, "vendedor");
  const noBanco = await usuariosRepo.buscarUsuarioPorEmail("intruso@teste.local");
  assert.equal(noBanco.papel, "vendedor");
});

test("e-mail repetido (mesmo com maiúsculas) devolve 409", async () => {
  const r = await enviar("/api/auth/register", { ...NOVO, email: "MARIA@teste.local" });
  assert.equal(r.status, 409);
});

test("entradas inválidas devolvem 400", async () => {
  const casos = [
    { ...NOVO, nome: "A" },
    { ...NOVO, nome: 123 },
    { ...NOVO, email: "sem-arroba" },
    { ...NOVO, senha: "curta1" },
    { ...NOVO, senha: "somenteletras" },
    { ...NOVO, senha: "12345678" },
    { ...NOVO, senha: "a1".repeat(40) }, // 80 bytes: acima do limite do bcrypt
    {},
  ];
  for (const corpo of casos) {
    const r = await enviar("/api/auth/register", corpo);
    assert.equal(r.status, 400, `esperava 400 para ${JSON.stringify(corpo).slice(0, 60)}`);
  }
});

test("login do usuário recém-cadastrado devolve token com papel vendedor", async () => {
  const r = await enviar("/api/auth/login", { email: NOVO.email, senha: NOVO.senha });
  assert.equal(r.status, 200);
  const payload = jwt.verify(r.corpo.token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  assert.equal(payload.papel, "vendedor");
});

test("senha errada e e-mail inexistente dão o mesmo 401 (não revela se o e-mail existe)", async () => {
  const errada = await enviar("/api/auth/login", { email: NOVO.email, senha: "SenhaErrada1" });
  const inexistente = await enviar("/api/auth/login", { email: "ninguem@teste.local", senha: "SenhaErrada1" });
  assert.equal(errada.status, 401);
  assert.equal(inexistente.status, 401);
  assert.equal(errada.corpo.erro, inexistente.corpo.erro);
});

test("rate limit: muitas tentativas de login seguidas acabam em 429", async () => {
  let recebeu429 = false;
  for (let i = 0; i < 15 && !recebeu429; i += 1) {
    const r = await enviar("/api/auth/login", { email: NOVO.email, senha: "SenhaErrada1" });
    recebeu429 = r.status === 429;
  }
  assert.ok(recebeu429, "o limitador deveria bloquear após 10 tentativas");
}); 