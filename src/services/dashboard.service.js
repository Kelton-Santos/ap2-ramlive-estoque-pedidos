// Monta o dashboard gerencial: restringe ao gerente e transforma números brutos em indicadores.
// Camada: Serviços (regras de negócio). Não contém SQL.

const dashboardRepo = require("../repositories/dashboard.repository");
const ErroDominio = require("../errors/ErroDominio");

/**
 * Arredonda para 2 casas, evitando sobras de ponto flutuante (ex.: 60.166666).
 *
 * @param {number} valor número em reais
 * @returns {number}
 */
function arredondar(valor) {
  return Math.round(valor * 100) / 100;
}

/**
 * Devolve os indicadores do dashboard para o gerente.
 *
 * Regra de acesso: só o gerente vê faturamento e ranking. A rota exige login, mas quem
 * garante o papel é este serviço: se alguém reaproveitar a função em outra rota, o
 * vendedor continua barrado.
 * Regra de cálculo: ticket médio = vendas do dia / pedidos do dia (0 se não houve pedido,
 * para nunca dividir por zero).
 *
 * @param {{ id: number, papel: string }} usuario usuário autenticado (vem do token JWT)
 * @returns {Promise<{
 *   hoje: { vendas: number, pedidos: number, cancelados: number, ticketMedio: number, vendedoresAtivos: number },
 *   variacoesEmAlerta: number,
 *   topVendedores: Array<{ vendedorId: number, nome: string, pedidos: number, totalVendido: number }>,
 *   ultimos7Dias: Array<{ dia: string, total: number, pedidos: number }>,
 *   totalSemana: number
 * }>} indicadores prontos para a tela
 * @throws {ErroDominio} 403 se o usuário não for gerente
 */
async function obterDashboard(usuario) {
  if (usuario.papel !== "gerente") {
    throw new ErroDominio("Apenas o gerente pode acessar o dashboard.", 403);
  }

  const bruto = await dashboardRepo.consultarIndicadores();
  const { pedidos, vendas, cancelados, vendedoresAtivos } = bruto.hoje;

  const ultimos7Dias = bruto.serie.map(({ dia, total, pedidos: qtd }) => ({
    dia,
    total,
    pedidos: qtd,
  }));

  return {
    hoje: {
      vendas,
      pedidos,
      cancelados,
      vendedoresAtivos,
      ticketMedio: pedidos > 0 ? arredondar(vendas / pedidos) : 0,
    },
    variacoesEmAlerta: bruto.alertas,
    topVendedores: bruto.topVendedores.map((v) => ({
      vendedorId: v.vendedor_id,
      nome: v.vendedor_nome,
      pedidos: v.pedidos,
      totalVendido: v.total_vendido,
    })),
    ultimos7Dias,
    totalSemana: arredondar(ultimos7Dias.reduce((soma, d) => soma + d.total, 0)),
  };
}

module.exports = { obterDashboard };