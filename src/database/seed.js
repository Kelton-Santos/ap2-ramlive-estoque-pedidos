// Popula o banco SQLite com dados iniciais de usuarios, grade de produtos e pedidos.
// Camada: Banco de Dados / Seed.

const bcrypt = require("bcryptjs");
const { abrirBanco } = require("../config/database");

const SALT_ROUNDS = 10;

/**
 * Executa comando SQL parametrizado em uma conexão SQLite.
 *
 * @param {import("sqlite3").Database} db conexão ativa do SQLite
 * @param {string} sql instrução SQL com marcadores '?'
 * @param {Array<*>} [params=[]] valores dos parâmetros
 * @returns {Promise<{ lastID: number, changes: number }>}
 */
function runDb(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

/**
 * Busca uma linha usando consulta SQL parametrizada.
 *
 * @param {import("sqlite3").Database} db conexão ativa do SQLite
 * @param {string} sql consulta SQL com marcadores '?'
 * @param {Array<*>} [params=[]] valores dos parâmetros
 * @returns {Promise<Object|undefined>}
 */
function getDb(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

/**
 * Garante a existência de um usuário sem duplicar registros ao rodar o seed novamente.
 *
 * @param {import("sqlite3").Database} db conexão ativa do SQLite
 * @param {{ nome: string, email: string, senha: string, papel: string }} usuario
 * @returns {Promise<number>} ID do usuário
 */
async function garantirUsuario(db, { nome, email, senha, papel }) {
  const existente = await getDb(
    db,
    `SELECT id FROM usuarios WHERE LOWER(email) = LOWER(?)`,
    [email]
  );
  if (existente) {
    return existente.id;
  }

  // Gera hash bcrypt em vez de gravar senha em texto puro no banco ou no código.
  const senhaHash = await bcrypt.hash(senha, SALT_ROUNDS);
  const res = await runDb(
    db,
    `INSERT INTO usuarios (nome, email, senha_hash, papel)
     VALUES (?, ?, ?, ?)`,
    [nome, email.trim().toLowerCase(), senhaHash, papel]
  );
  return res.lastID;
}

/**
 * Garante a existência de um produto pelo SKU único.
 *
 * @param {import("sqlite3").Database} db conexão ativa do SQLite
 * @param {{ codigoSku: string, nome: string, categoria: string, precoUnitario: number, ativo: number }} produto
 * @returns {Promise<number>} ID do produto
 */
async function garantirProduto(db, { codigoSku, nome, categoria, precoUnitario, ativo = 1 }) {
  const skuLimpo = codigoSku.trim().toUpperCase();
  const existente = await getDb(
    db,
    `SELECT id FROM produtos WHERE codigo_sku = ?`,
    [skuLimpo]
  );
  if (existente) {
    return existente.id;
  }

  const res = await runDb(
    db,
    `INSERT INTO produtos (codigo_sku, nome, categoria, preco_unitario, ativo)
     VALUES (?, ?, ?, ?, ?)`,
    [skuLimpo, nome, categoria, precoUnitario, ativo]
  );
  return res.lastID;
}

/**
 * Garante a existência de uma variação de grade (cor e numeração) para o produto.
 *
 * @param {import("sqlite3").Database} db conexão ativa do SQLite
 * @param {{ produtoId: number, cor: string, numeracao: string, estoqueAtual: number, estoqueMinimo: number }} variacao
 * @returns {Promise<number>} ID da variação
 */
async function garantirVariacao(db, { produtoId, cor, numeracao, estoqueAtual, estoqueMinimo }) {
  const existente = await getDb(
    db,
    `SELECT id
     FROM variacoes_produto
     WHERE produto_id = ? AND LOWER(cor) = LOWER(?) AND LOWER(numeracao) = LOWER(?)`,
    [produtoId, cor, String(numeracao)]
  );
  if (existente) {
    return existente.id;
  }

  const res = await runDb(
    db,
    `INSERT INTO variacoes_produto (produto_id, cor, numeracao, estoque_atual, estoque_minimo)
     VALUES (?, ?, ?, ?, ?)`,
    [produtoId, cor, String(numeracao), estoqueAtual, estoqueMinimo]
  );
  return res.lastID;
}

/**
 * Garante a criação de um pedido inicial e baixa o estoque correspondente apenas na primeira inserção.
 * Evita descontar estoque repetidas vezes caso o script de seed seja executado mais de uma vez.
 *
 * @param {import("sqlite3").Database} db conexão ativa do SQLite
 * @param {{ vendedorId: number, status: string, itens: Array<{ variacaoId: number, quantidade: number, precoUnitario: number }> }} pedido
 * @returns {Promise<void>}
 */
async function garantirPedidoInicial(db, { vendedorId, status, itens }) {
  const existente = await getDb(
    db,
    `SELECT id FROM pedidos WHERE vendedor_id = ? AND status = ? ORDER BY id ASC LIMIT 1`,
    [vendedorId, status]
  );
  if (existente) {
    return;
  }

  const valorTotal = Number(
    itens
      .reduce((acc, item) => acc + item.quantidade * item.precoUnitario, 0)
      .toFixed(2)
  );

  const pedidoRes = await runDb(
    db,
    `INSERT INTO pedidos (vendedor_id, status, valor_total)
     VALUES (?, ?, ?)`,
    [vendedorId, status, valorTotal]
  );

  for (const item of itens) {
    await runDb(
      db,
      `INSERT INTO itens_pedido (pedido_id, variacao_id, quantidade, preco_unitario)
       VALUES (?, ?, ?, ?)`,
      [pedidoRes.lastID, item.variacaoId, item.quantidade, item.precoUnitario]
    );

    if (status === "confirmado") {
      await runDb(
        db,
        `UPDATE variacoes_produto
         SET estoque_atual = CASE
           WHEN estoque_atual - ? >= 0 THEN estoque_atual - ?
           ELSE 0
         END
         WHERE id = ?`,
        [item.quantidade, item.quantidade, item.variacaoId]
      );
    }
  }
}

/**
 * Executa o povoamento inicial do banco de forma transacional.
 *
 * @returns {Promise<void>}
 */
async function executarSeed() {
  const db = await abrirBanco();
  try {
    await runDb(db, "BEGIN IMMEDIATE TRANSACTION;");

        const gerenteId = await garantirUsuario(db, {
      nome: "Carlos Gerente",
      email: "carlos.gerente@ramlive.local",
      senha: "Gerente@123",
      papel: "gerente",
    });

    const vendedorId = await garantirUsuario(db, {
      nome: "Luana Vendedora",
      email: "luana.vendedora@ramlive.local",
      senha: "Vendedor@123",
      papel: "vendedor",
    });

    const tenisId = await garantirProduto(db, {
      codigoSku: "RL-TEN-01",
      nome: "Tenis Casual Urbano",
      categoria: "calcados",
      precoUnitario: 249.9,
      ativo: 1,
    });

    const camisaId = await garantirProduto(db, {
      codigoSku: "RL-CAM-02",
      nome: "Camiseta Malha Pima",
      categoria: "confeccoes",
      precoUnitario: 119.9,
      ativo: 1,
    });

    // Inclui saldos normais, baixo/no mínimo e zerado para testar alertas e reposição na grade.
    const tenisPreto38 = await garantirVariacao(db, {
      produtoId: tenisId,
      cor: "Preto",
      numeracao: "38",
      estoqueAtual: 6,
      estoqueMinimo: 2,
    });

    const tenisBranco39 = await garantirVariacao(db, {
      produtoId: tenisId,
      cor: "Branco",
      numeracao: "39",
      estoqueAtual: 1,
      estoqueMinimo: 2,
    });

    await garantirVariacao(db, {
      produtoId: tenisId,
      cor: "Preto",
      numeracao: "40",
      estoqueAtual: 0,
      estoqueMinimo: 2,
    });

    const camisaMarinhoM = await garantirVariacao(db, {
      produtoId: camisaId,
      cor: "Marinho",
      numeracao: "M",
      estoqueAtual: 5,
      estoqueMinimo: 2,
    });

    await garantirVariacao(db, {
      produtoId: camisaId,
      cor: "Areia",
      numeracao: "G",
      estoqueAtual: 2,
      estoqueMinimo: 2,
    });

    await garantirPedidoInicial(db, {
      vendedorId,
      status: "confirmado",
      itens: [
        { variacaoId: tenisPreto38, quantidade: 1, precoUnitario: 249.9 },
        { variacaoId: camisaMarinhoM, quantidade: 1, precoUnitario: 119.9 },
      ],
    });

    await garantirPedidoInicial(db, {
      vendedorId: gerenteId,
      status: "cancelado",
      itens: [
        { variacaoId: tenisBranco39, quantidade: 1, precoUnitario: 249.9 },
      ],
    });

    await runDb(db, "COMMIT;");
    console.log("Seed Ramlive concluido com sucesso.");
  } catch (err) {
    try {
      await runDb(db, "ROLLBACK;");
    } catch (_rollbackErr) {
      // Mantém o erro original caso o rollback falhe.
    }
    throw err;
  } finally {
    db.close();
  }
}

executarSeed().catch((err) => {
  console.error("Erro ao executar seed:", err);
  process.exit(1);
});