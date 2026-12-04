// Consultas de agregação do dashboard gerencial: vendas do dia, ranking, alertas e série de 7 dias.
// Camada: Dados (Repositório). Só leitura; todas as consultas são fixas e parametrizadas.

const { comConexao, getDb, allDb } = require("./pedidos.repository");

// Por que 'localtime': criado_em é gravado em UTC (datetime('now')). Sem converter, uma venda
// feita às 22h em Quixadá (UTC-3) cairia no dia seguinte e "vendas do dia" ficaria errado.
// A janela de 7 dias é fixa: hoje + 6 dias anteriores ('-6 days').

/**
 * Busca, em uma única conexão, todos os números que o dashboard exibe.
 * Pedidos cancelados nunca entram em valor vendido, ranking ou série.
 *
 * @returns {Promise<{
 *   hoje: { pedidos: number, vendas: number, cancelados: number, vendedoresAtivos: number },
 *   alertas: number,
 *   topVendedores: Array<{ vendedor_id: number, vendedor_nome: string, pedidos: number, total_vendido: number }>,
 *   serie: Array<{ dia: string, total: number, pedidos: number }>
 * }>} números brutos, sem formatação
 * @throws {Error} se qualquer consulta falhar
 */
function consultarIndicadores() {
  return comConexao(async (db) => {
    const [hoje, alertas, topVendedores, serie] = await Promise.all([
      // Agregação: COUNT/SUM condicionais em uma só passada pela tabela.
      getDb(
        db,
        `SELECT
           COUNT(CASE WHEN status <> 'cancelado' THEN 1 END) AS pedidos,
           ROUND(COALESCE(SUM(CASE WHEN status <> 'cancelado' THEN valor_total END), 0), 2) AS vendas,
           COUNT(CASE WHEN status = 'cancelado' THEN 1 END) AS cancelados,
           COUNT(DISTINCT CASE WHEN status <> 'cancelado' THEN vendedor_id END) AS vendedoresAtivos
         FROM pedidos
         WHERE date(criado_em, 'localtime') = date('now', 'localtime')`
      ),

      // Mesmo critério do relatório de estoque baixo: saldo no mínimo ou abaixo, produto ativo.
      getDb(
        db,
        `SELECT COUNT(*) AS total
         FROM variacoes_produto v
         INNER JOIN produtos p ON p.id = v.produto_id
         WHERE p.ativo = 1 AND v.estoque_atual <= v.estoque_minimo`
      ),

      // JOIN + GROUP BY: ranking dos 3 maiores vendedores da janela de 7 dias.
      allDb(
        db,
        `SELECT u.id AS vendedor_id, u.nome AS vendedor_nome,
                COUNT(p.id) AS pedidos,
                ROUND(SUM(p.valor_total), 2) AS total_vendido
         FROM pedidos p
         INNER JOIN usuarios u ON u.id = p.vendedor_id
         WHERE p.status <> 'cancelado'
           AND date(p.criado_em, 'localtime') >= date('now', 'localtime', '-6 days')
         GROUP BY u.id, u.nome
         ORDER BY total_vendido DESC, u.nome ASC
         LIMIT 3`
      ),

      // CTE recursiva gera os 7 dias e o LEFT JOIN preenche com zero os dias sem venda,
      // assim o gráfico sempre recebe 7 pontos e a tela não precisa "adivinhar" lacunas.
      allDb(
        db,
        `WITH RECURSIVE dias(d) AS (
           SELECT date('now', 'localtime', '-6 days')
           UNION ALL
           SELECT date(d, '+1 day') FROM dias WHERE d < date('now', 'localtime')
         )
         SELECT dias.d AS dia,
                ROUND(COALESCE(SUM(p.valor_total), 0), 2) AS total,
                COUNT(p.id) AS pedidos
         FROM dias
         LEFT JOIN pedidos p
           ON date(p.criado_em, 'localtime') = dias.d AND p.status <> 'cancelado'
         GROUP BY dias.d
         ORDER BY dias.d ASC`
      ),
    ]);

    return { hoje, alertas: alertas.total, topVendedores, serie };
  });
}

module.exports = { consultarIndicadores };