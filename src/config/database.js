// Gerencia a conexao com o banco SQLite e inicializa tabelas, chaves e restricoes.
// Camada: Configuracao / Banco de Dados.

const fs = require("fs");
const path = require("path");
const sqlite3 = require("sqlite3").verbose();
const config = require("./env");

/**
 * Abre a conexão com o SQLite e garante que as tabelas e restrições existam.
 * Cria o diretório do arquivo do banco caso ainda não exista no ambiente local.
 *
 * @returns {Promise<sqlite3.Database>} instância conectada do banco SQLite
 * @throws {Error} se falhar ao abrir a conexão ou aplicar o esquema inicial
 */
function abrirBanco() {
  return new Promise((resolve, reject) => {
    const caminhoResolvido = path.resolve(config.dbPath);
    fs.mkdirSync(path.dirname(caminhoResolvido), { recursive: true });

    const db = new sqlite3.Database(caminhoResolvido, (err) => {
      if (err) {
        return reject(new Error(`Erro ao abrir banco SQLite: ${err.message}`));
      }

      // SQLite desativa chaves estrangeiras por padrão; ativar aqui garante integridade relacional.
      db.serialize(() => {
        db.run("PRAGMA foreign_keys = ON;");

        db.run(`
          CREATE TABLE IF NOT EXISTS usuarios (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nome TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            senha_hash TEXT NOT NULL,
            papel TEXT NOT NULL CHECK (papel IN ('vendedor', 'gerente')),
            criado_em TEXT NOT NULL DEFAULT (datetime('now'))
          );
        `);

        db.run(`
          CREATE TABLE IF NOT EXISTS produtos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            codigo_sku TEXT NOT NULL UNIQUE,
            nome TEXT NOT NULL,
            categoria TEXT NOT NULL CHECK (categoria IN ('calcados', 'confeccoes')),
            preco_unitario REAL NOT NULL CHECK (preco_unitario > 0),
            ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
            criado_em TEXT NOT NULL DEFAULT (datetime('now'))
          );
        `);

        // Restrição UNIQUE impede duas linhas iguais para a mesma cor e numeração no mesmo produto,
        // e CHECK evita estoque negativo mesmo se houver falha em camada superior.
        db.run(`
          CREATE TABLE IF NOT EXISTS variacoes_produto (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            produto_id INTEGER NOT NULL,
            cor TEXT NOT NULL,
            numeracao TEXT NOT NULL,
            estoque_atual INTEGER NOT NULL CHECK (estoque_atual >= 0),
            estoque_minimo INTEGER NOT NULL DEFAULT 0 CHECK (estoque_minimo >= 0),
            FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE RESTRICT,
            UNIQUE (produto_id, cor, numeracao)
          );
        `);

        db.run(`
          CREATE TABLE IF NOT EXISTS pedidos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            vendedor_id INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'confirmado' CHECK (status IN ('confirmado', 'cancelado')),
            valor_total REAL NOT NULL CHECK (valor_total >= 0),
            criado_em TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (vendedor_id) REFERENCES usuarios(id) ON DELETE RESTRICT
          );
        `);

        db.run(`
          CREATE TABLE IF NOT EXISTS itens_pedido (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            pedido_id INTEGER NOT NULL,
            variacao_id INTEGER NOT NULL,
            quantidade INTEGER NOT NULL CHECK (quantidade > 0),
            preco_unitario REAL NOT NULL CHECK (preco_unitario > 0),
            FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
            FOREIGN KEY (variacao_id) REFERENCES variacoes_produto(id) ON DELETE RESTRICT,
            UNIQUE (pedido_id, variacao_id)
          );
        `, (ddlErr) => {
          if (ddlErr) {
            return reject(new Error(`Erro ao criar tabelas: ${ddlErr.message}`));
          }
          resolve(db);
        });
      });
    });
  });
}

module.exports = { abrirBanco };