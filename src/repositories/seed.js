// Popula o banco de dados com usuarios, produtos, grade (cor/numeracao) e pedidos de exemplo.
// Camada: Dados (Seed).

const bcrypt = require("bcryptjs");
const { abrirBanco } = require("../config/database");

/**
 * Executa uma instrução SQL parametrizada de escrita dentro de uma promise.
 *
 * @param {import("sqlite3").Database} db conexão ativa
 * @param {string} sql consulta SQL parametrizada com '?'
 * @param {Array<*>} [params=[]] valores dos parâmetros
 * @returns {Promise<{ lastID: number, changes: number }>} resultado da execução
 */
function runAsync(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

/**
 * Executa uma consulta SQL parametrizada de leitura retornando uma linha.
 *
 * @param {import("sqlite3").Database} db conexão ativa
 * @param {string} sql consulta SQL parametrizada com '?'
 * @param {Array<*>} [params=[]] valores dos parâmetros
 * @returns {Promise<Object|undefined>} linha encontrada
 */
function getAsync(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

/**
 * Insere dados iniciais idempotentes para testes locais e demonstração.
 * Usa hash bcrypt para não armazenar senhas em texto puro nem no seed.
 *
 * @returns {Promise<void>}
 * @throws {Error} se ocorrer falha durante o seed
 */
async function rodarSeed() {
  const db = await abrirBanco();

  try {
    await runAsync(db, "BEGIN TRANSACTION;");

    // Senhas de demonstração documentadas no README; nunca guardadas em texto puro.
    const hashVendedor = await bcrypt.hash("Vendedor@123", 10);
    const hashGerente = await bcrypt.hash("Gerente@123", 10);

    await runAsync(
      db,
      `INSERT OR IGNORE INTO usuarios (nome, email, senha_hash, papel)
       VALUES (?, ?, ?, ?)`,
      ["Luana Vendedora", "luana.vendedora@ramlive.local", hashVendedor, "vendedor"]
    );

    await runAsync(
      db,
      `INSERT OR IGNORE INTO usuarios (nome, email, senha_hash, papel)
       VALUES (?, ?, ?, ?)`,
      ["Carlos Gerente", "carlos.gerente@ramlive.local", hashGerente, "gerente"]
    );

    await runAsync(
      db,
      `INSERT OR IGNORE INTO produtos (codigo_sku, nome, categoria, preco_unitario, ativo)
       VALUES (?, ?, ?, ?, 1)`,
      ["TEN-CORRE3", "Tênis Corre 3", "calcados", 399.9]
    );

    await runAsync(
      db,
      `INSERT OR IGNORE INTO produtos (codigo_sku, nome, categoria, preco_unitario, ativo)
       VALUES (?, ?, ?, ?, 1)`,
      ["CAM-MALHA01", "Camiseta Malha Básica", "confeccoes", 79.9]
    );

    const tenis = await getAsync(db, "SELECT id FROM produtos WHERE codigo_sku = ?", ["TEN-CORRE3"]);
    const camiseta = await getAsync(db, "SELECT id FROM produtos WHERE codigo_sku = ?", ["CAM-MALHA01"]);

    if (tenis) {
      await runAsync(
        db,
        `INSERT OR IGNORE INTO variacoes_produto (produto_id, cor, numeracao, estoque_atual, estoque_minimo)
         VALUES (?, ?, ?, ?, ?)`,
        [tenis.id, "Preto/Verde", "40", 5, 2]
      );
      await runAsync(
        db,
        `INSERT OR IGNORE INTO variacoes_produto (produto_id, cor, numeracao, estoque_atual, estoque_minimo)
         VALUES (?, ?, ?, ?, ?)`,
        [tenis.id, "Branco/Azul", "39", 2, 2]
      );
    }

    if (camiseta) {
      await runAsync(
        db,
        `INSERT OR IGNORE INTO variacoes_produto (produto_id, cor, numeracao, estoque_atual, estoque_minimo)
         VALUES (?, ?, ?, ?, ?)`,
        [camiseta.id, "Preto", "M", 10, 3]
      );
    }

    await runAsync(db, "COMMIT;");
    console.log("Seed concluído com sucesso.");
  } catch (err) {
    await runAsync(db, "ROLLBACK;");
    throw err;
  } finally {
    db.close();
  }
}

rodarSeed().catch((err) => {
  console.error("Falha ao executar seed:", err.message);
  process.exit(1);
});