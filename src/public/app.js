// Consome a API da Ramlive com fetch, gerencia acesso por perfil, telas, grade por cor/numeracao, estados e bloqueio de duplo clique.
// Camada: Front-end (JS).

const CHAVE_SESSAO = "ramlive_sessao_v2";


const estado = {
  token: null,
  usuario: null,
  telaAtiva: "dashboard",
  catalogo: [],
  pedidos: [],
  vendas: [],
  estoqueBaixo: [],
  produtoSelecionadoId: null,
  carrinho: [],
  formaPagamento: "Dinheiro",
  enviandoLogin: false,
  enviandoCadastro: false,
  enviandoPedido: false,
  enviandoProduto: false,
  enviandoVariacao: false,
  enviandoAjuste: false,
  cancelandoPedidoIds: new Set(),
  excluindoVariacaoIds: new Set(),
};

const refs = {
  telaLogin: document.getElementById("tela-login"),
  formLogin: document.getElementById("form-login"),
  loginSenha: document.getElementById("login-senha"),
  btnLogin: document.getElementById("btn-login"),
  loginFeedback: document.getElementById("login-feedback"),
  painelEntrar: document.getElementById("painel-entrar"),
  painelCadastro: document.getElementById("painel-cadastro"),
  loginEmail: document.getElementById("login-email"),
  btnIrCadastro: document.getElementById("btn-ir-cadastro"),
  btnIrLogin: document.getElementById("btn-ir-login"),
  formCadastro: document.getElementById("form-cadastro"),
  cadNome: document.getElementById("cad-nome"),
  cadEmail: document.getElementById("cad-email"),
  cadSenha: document.getElementById("cad-senha"),
  btnCadastro: document.getElementById("btn-cadastro"),
  cadFeedback: document.getElementById("cad-feedback"),
  appShell: document.getElementById("app-shell"),
  usuarioNome: document.getElementById("usuario-nome"),
  usuarioPapel: document.getElementById("usuario-papel"),
  btnSair: document.getElementById("btn-sair"),
  navItens: Array.from(document.querySelectorAll(".nav-item")),
  navGerente: Array.from(document.querySelectorAll(".nav-gerente")),
  paineis: Array.from(document.querySelectorAll(".tela-painel")),
  // Dashboard
  dashSaudacao: document.getElementById("dash-saudacao"),
  btnAtualizarDashboard: document.getElementById("btn-atualizar-dashboard"),
  kpiTotalPedidos: document.getElementById("kpi-total-pedidos"),
  kpiPedidosDetalhe: document.getElementById("kpi-pedidos-detalhe"),
  kpiVolumeVendas: document.getElementById("kpi-volume-vendas"),
  kpiVolumeDetalhe: document.getElementById("kpi-volume-detalhe"),
  kpiTotalEstoque: document.getElementById("kpi-total-estoque"),
  kpiEstoqueDetalhe: document.getElementById("kpi-estoque-detalhe"),
  kpiAlertaBaixo: document.getElementById("kpi-alerta-baixo"),
  dashPedidosStatus: document.getElementById("dash-pedidos-status"),
  dashPedidosLista: document.getElementById("dash-pedidos-lista"),
  dashGradeStatus: document.getElementById("dash-grade-status"),
  dashGradeLista: document.getElementById("dash-grade-lista"),
  // Estoque
  btnAtualizarEstoque: document.getElementById("btn-atualizar-estoque"),
  filtroBusca: document.getElementById("filtro-busca"),
  filtroCategoria: document.getElementById("filtro-categoria"),
  filtroCor: document.getElementById("filtro-cor"),
  estoqueStatus: document.getElementById("estoque-status"),
  estoqueLayout: document.getElementById("estoque-layout"),
  tabelaGradeCorpo: document.getElementById("tabela-grade-corpo"),
  fichaProdutoVazio: document.getElementById("ficha-produto-vazio"),
  fichaProdutoConteudo: document.getElementById("ficha-produto-conteudo"),
  fichaSku: document.getElementById("ficha-sku"),
  fichaPreco: document.getElementById("ficha-preco"),
  fichaNome: document.getElementById("ficha-nome"),
  fichaCategoria: document.getElementById("ficha-categoria"),
  fichaGradeLista: document.getElementById("ficha-grade-lista"),
  // Pedidos
  btnAtualizarPedidos: document.getElementById("btn-atualizar-pedidos"),
  formAdicionarItem: document.getElementById("form-adicionar-item"),
  pedidoProduto: document.getElementById("pedido-produto"),
  pedidoCor: document.getElementById("pedido-cor"),
  pedidoNumeracao: document.getElementById("pedido-numeracao"),
  pedidoQuantidade: document.getElementById("pedido-quantidade"),
  pedidoDisponivel: document.getElementById("pedido-disponivel"),
  btnAdicionarItem: document.getElementById("btn-adicionar-item"),
  btnLimparCarrinho: document.getElementById("btn-limpar-carrinho"),
  pedidoFeedback: document.getElementById("pedido-feedback"),
  carrinhoVazio: document.getElementById("carrinho-vazio"),
  carrinhoConteudo: document.getElementById("carrinho-conteudo"),
  carrinhoItens: document.getElementById("carrinho-itens"),
  resumoQtdItens: document.getElementById("resumo-qtd-itens"),
  resumoValorTotal: document.getElementById("resumo-valor-total"),
  btnFinalizarPedido: document.getElementById("btn-finalizar-pedido"),
  pedidosStatus: document.getElementById("pedidos-status"),
  pedidosLista: document.getElementById("pedidos-lista"),
  // Cadastros (Gerente)
  formNovoProduto: document.getElementById("form-novo-produto"),
  btnSalvarProduto: document.getElementById("btn-salvar-produto"),
  cadProdutoFeedback: document.getElementById("cad-produto-feedback"),
  formNovaVariacao: document.getElementById("form-nova-variacao"),
  varProduto: document.getElementById("var-produto"),
  btnAdicionarVariacao: document.getElementById("btn-adicionar-variacao"),
  varFeedback: document.getElementById("var-feedback"),
  formAjusteVariacao: document.getElementById("form-ajuste-variacao"),
  ajVariacao: document.getElementById("aj-variacao"),
  ajEstoque: document.getElementById("aj-estoque"),
  ajMinimo: document.getElementById("aj-minimo"),
  btnSalvarAjuste: document.getElementById("btn-salvar-ajuste"),
  ajFeedback: document.getElementById("aj-feedback"),
  // Relatórios (Gerente)
  btnAtualizarRelatorios: document.getElementById("btn-atualizar-relatorios"),
  relVendasStatus: document.getElementById("rel-vendas-status"),
  relVendasLista: document.getElementById("rel-vendas-lista"),
  relEstoqueStatus: document.getElementById("rel-estoque-status"),
  relEstoqueLista: document.getElementById("rel-estoque-lista"),
  // Caixa
  pgtoBotoes: Array.from(document.querySelectorAll(".pgto-btn")),
  caixaValorVenda: document.getElementById("caixa-valor-venda"),
  caixaValorRecebido: document.getElementById("caixa-valor-recebido"),
  caixaFormaTexto: document.getElementById("caixa-forma-texto"),
  caixaVendaTexto: document.getElementById("caixa-venda-texto"),
  caixaTrocoTexto: document.getElementById("caixa-troco-texto"),
};

function moeda(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function definirEstado(statusEl, alvoEl, tipo, mensagem) {
  statusEl.classList.remove("oculto", "estado-erro");
  if (tipo === "sucesso") {
    statusEl.classList.add("oculto");
    alvoEl.classList.remove("oculto");
    return;
  }
  alvoEl.classList.add("oculto");
  statusEl.textContent = mensagem;
  if (tipo === "erro") {
    statusEl.classList.add("estado-erro");
  }
}

function mostrarFeedback(el, tipo, mensagem) {
  el.classList.remove("oculto", "feedback-sucesso", "feedback-erro");
  el.textContent = mensagem;
  el.classList.add(tipo === "sucesso" ? "feedback-sucesso" : "feedback-erro");
}

function esconderFeedback(el) {
  el.classList.add("oculto");
  el.textContent = "";
}

async function api(caminho, opcoes = {}) {
  const headers = { ...(opcoes.headers || {}) };
  if (opcoes.body) headers["Content-Type"] = "application/json";
  if (estado.token) headers.Authorization = `Bearer ${estado.token}`;

  const resp = await fetch(caminho, { ...opcoes, headers });
  if (resp.status === 204) return null;

  const dados = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    if (resp.status === 401 && caminho !== "/api/auth/login") {
      limparSessao();
      atualizarSessaoUI();
    }
    const err = new Error(dados.erro || `Erro na requisição (${resp.status}).`);
    err.status = resp.status;
    throw err;
  }
  return dados;
}

function salvarSessao(token, usuario) {
  estado.token = token;
  estado.usuario = usuario;
  sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify({ token, usuario }));
}

function limparSessao() {
  estado.token = null;
  estado.usuario = null;
  estado.catalogo = [];
  estado.pedidos = [];
  estado.vendas = [];
  estado.estoqueBaixo = [];
  estado.carrinho = [];
  sessionStorage.removeItem(CHAVE_SESSAO);
}

function restaurarSessao() {
  try {
    const bruto = sessionStorage.getItem(CHAVE_SESSAO);
    if (!bruto) return;
    const parsed = JSON.parse(bruto);
    if (parsed?.token && parsed?.usuario) {
      estado.token = parsed.token;
      estado.usuario = parsed.usuario;
    }
  } catch (_e) {
    limparSessao();
  }
}

function irParaTela(nomeTela) {
  const ehGerente = estado.usuario?.papel === "gerente";
  if ((nomeTela === "cadastros" || nomeTela === "relatorios") && !ehGerente) {
    nomeTela = "dashboard";
  }

  estado.telaAtiva = nomeTela;

  for (const item of refs.navItens) {
    item.classList.toggle("ativa", item.dataset.tela === nomeTela);
  }
  for (const painel of refs.paineis) {
    painel.classList.toggle("oculto", painel.id !== `tela-${nomeTela}`);
  }
}

function atualizarSessaoUI() {
  const logado = Boolean(estado.token && estado.usuario);
  const ehGerente = estado.usuario?.papel === "gerente";

  refs.telaLogin.classList.toggle("oculto", logado);
  refs.appShell.classList.toggle("oculto", !logado);

  for (const el of refs.navGerente) {
    el.classList.toggle("oculto", !ehGerente);
  }

  if (logado) {
    refs.usuarioNome.textContent = estado.usuario.nome;
    refs.usuarioPapel.textContent = `Perfil: ${estado.usuario.papel}`;
    refs.dashSaudacao.textContent = `Olá, ${estado.usuario.nome}!`;
    irParaTela(estado.telaAtiva);
  } else {
    estado.telaAtiva = "dashboard";
  }
}

function achatarVariacoes() {
  const linhas = [];
  for (const prod of estado.catalogo) {
    for (const v of prod.variacoes || []) {
      linhas.push({
        variacaoId: v.id,
        produtoId: prod.id,
        codigoSku: prod.codigoSku,
        produtoNome: prod.nome,
        categoria: prod.categoria,
        precoUnitario: prod.precoUnitario,
        cor: v.cor,
        numeracao: v.numeracao,
        estoqueAtual: v.estoqueAtual,
        estoqueMinimo: v.estoqueMinimo,
      });
    }
  }
  return linhas;
}

function atualizarKpis() {
  const linhas = achatarVariacoes();
  const totalUnidades = linhas.reduce((acc, l) => acc + Number(l.estoqueAtual || 0), 0);
  const alertasBaixo = linhas.filter((l) => l.estoqueAtual <= l.estoqueMinimo).length;

  const confirmados = estado.pedidos.filter((p) => p.status === "confirmado");
  const totalConfirmado = confirmados.reduce((acc, p) => acc + Number(p.valor_total || 0), 0);

  refs.kpiTotalPedidos.textContent = String(estado.pedidos.length);
  refs.kpiPedidosDetalhe.textContent = `${confirmados.length} confirmados`;

  if (estado.usuario?.papel === "gerente" && estado.vendas.length > 0) {
    const somaRelatorio = estado.vendas.reduce((acc, v) => acc + Number(v.valor_total_vendido || 0), 0);
    refs.kpiVolumeVendas.textContent = moeda(somaRelatorio);
    refs.kpiVolumeDetalhe.textContent = "Consolidado por vendedor";
  } else {
    refs.kpiVolumeVendas.textContent = moeda(totalConfirmado);
    refs.kpiVolumeDetalhe.textContent = "Pedidos confirmados";
  }

  refs.kpiTotalEstoque.textContent = String(totalUnidades);
  refs.kpiEstoqueDetalhe.textContent = `${linhas.length} variações em grade`;
  refs.kpiAlertaBaixo.textContent = String(alertasBaixo);
}

function renderizarDashboardListas() {
  refs.dashPedidosLista.textContent = "";
  if (estado.pedidos.length === 0) {
    definirEstado(refs.dashPedidosStatus, refs.dashPedidosLista, "vazio", "Nenhum pedido registrado.");
  } else {
    for (const p of estado.pedidos.slice(0, 5)) {
      const div = document.createElement("div");
      div.className = "linha-card";
      const esq = document.createElement("div");
      const tit = document.createElement("strong");
      tit.textContent = `Pedido #${p.id} (${p.status})`;
      const sub = document.createElement("div");
      sub.className = "linha-meta";
      sub.textContent = `${p.vendedor_nome} · ${p.criado_em}`;
      esq.append(tit, sub);

      const val = document.createElement("strong");
      val.textContent = moeda(p.valor_total);
      div.append(esq, val);
      refs.dashPedidosLista.appendChild(div);
    }
    definirEstado(refs.dashPedidosStatus, refs.dashPedidosLista, "sucesso", "");
  }

  const linhas = achatarVariacoes();
  refs.dashGradeLista.textContent = "";
  if (linhas.length === 0) {
    definirEstado(refs.dashGradeStatus, refs.dashGradeLista, "vazio", "Nenhuma variação na grade.");
  } else {
    for (const l of linhas.slice(0, 6)) {
      const div = document.createElement("div");
      div.className = "linha-card";
      const esq = document.createElement("div");
      const tit = document.createElement("strong");
      tit.textContent = `${l.produtoNome} — ${l.cor} / Tam. ${l.numeracao}`;
      const sub = document.createElement("div");
      sub.className = "linha-meta";
      sub.textContent = `SKU ${l.codigoSku} · ${moeda(l.precoUnitario)}`;
      esq.append(tit, sub);

      const saldo = document.createElement("span");
      saldo.textContent = `${l.estoqueAtual} un.`;
      div.append(esq, saldo);
      refs.dashGradeLista.appendChild(div);
    }
    definirEstado(refs.dashGradeStatus, refs.dashGradeLista, "sucesso", "");
  }
}

function preencherFiltroCores() {
  const atual = refs.filtroCor.value;
  const cores = Array.from(new Set(achatarVariacoes().map((l) => l.cor))).sort();
  refs.filtroCor.textContent = "";

  const optTodas = document.createElement("option");
  optTodas.value = "todas";
  optTodas.textContent = "Todas as cores";
  refs.filtroCor.appendChild(optTodas);

  for (const cor of cores) {
    const opt = document.createElement("option");
    opt.value = cor;
    opt.textContent = cor;
    refs.filtroCor.appendChild(opt);
  }

  if (cores.includes(atual)) {
    refs.filtroCor.value = atual;
  }
}

function renderizarFichaProduto(produtoId) {
  const prod = estado.catalogo.find((p) => p.id === produtoId) || estado.catalogo[0];
  if (!prod) {
    refs.fichaProdutoVazio.classList.remove("oculto");
    refs.fichaProdutoConteudo.classList.add("oculto");
    return;
  }

  estado.produtoSelecionadoId = prod.id;
  refs.fichaProdutoVazio.classList.add("oculto");
  refs.fichaProdutoConteudo.classList.remove("oculto");

  refs.fichaSku.textContent = prod.codigoSku;
  refs.fichaPreco.textContent = moeda(prod.precoUnitario);
  refs.fichaNome.textContent = prod.nome;
  refs.fichaCategoria.textContent = `Categoria: ${prod.categoria}`;

  refs.fichaGradeLista.textContent = "";
  for (const v of prod.variacoes || []) {
    const li = document.createElement("li");
    li.className = "mini-grade-item";
    const esq = document.createElement("span");
    esq.textContent = `${v.cor} · Tam. ${v.numeracao}`;
    const dir = document.createElement("strong");
    dir.textContent = `${v.estoqueAtual} un.`;
    li.append(esq, dir);
    refs.fichaGradeLista.appendChild(li);
  }
}

function renderizarEstoque() {
  const termo = refs.filtroBusca.value.trim().toLowerCase();
  const cat = refs.filtroCategoria.value;
  const cor = refs.filtroCor.value;
  const ehGerente = estado.usuario?.papel === "gerente";

  const linhas = achatarVariacoes().filter((l) => {
    const bateBusca =
      !termo ||
      l.produtoNome.toLowerCase().includes(termo) ||
      l.codigoSku.toLowerCase().includes(termo);
    const bateCat = cat === "todas" || l.categoria === cat;
    const bateCor = cor === "todas" || l.cor === cor;
    return bateBusca && bateCat && bateCor;
  });

  refs.tabelaGradeCorpo.textContent = "";

  if (estado.catalogo.length === 0) {
    definirEstado(refs.estoqueStatus, refs.estoqueLayout, "vazio", "Nenhum produto cadastrado.");
    renderizarFichaProduto(null);
    return;
  }

  if (linhas.length === 0) {
    definirEstado(
      refs.estoqueStatus,
      refs.estoqueLayout,
      "vazio",
      "Nenhuma variação encontrada para os filtros selecionados."
    );
    return;
  }

  for (const l of linhas) {
    const tr = document.createElement("tr");
    tr.addEventListener("click", () => renderizarFichaProduto(l.produtoId));

    const tdProd = document.createElement("td");
    tdProd.textContent = l.produtoNome;

    const tdCor = document.createElement("td");
    tdCor.textContent = l.cor;

    const tdNum = document.createElement("td");
    tdNum.textContent = l.numeracao;

    const tdEst = document.createElement("td");
    tdEst.textContent = `${l.estoqueAtual} un.`;
    if (l.estoqueAtual <= l.estoqueMinimo) {
      const badge = document.createElement("span");
      badge.className = "badge-alerta";
      badge.textContent = "Baixo";
      tdEst.appendChild(badge);
    }

    const tdAcoes = document.createElement("td");
    const btnPedir = document.createElement("button");
    btnPedir.type = "button";
    btnPedir.className = "btn btn-secundario";
    btnPedir.textContent = "Pedir";
    btnPedir.addEventListener("click", (ev) => {
      ev.stopPropagation();
      selecionarVariacaoNoPedido(l.produtoId, l.cor, l.variacaoId);
      irParaTela("pedidos");
    });
    tdAcoes.appendChild(btnPedir);

    if (ehGerente) {
      const btnExcluir = document.createElement("button");
      btnExcluir.type = "button";
      btnExcluir.className = "btn btn-perigo";
      btnExcluir.style.marginLeft = "0.35rem";
      btnExcluir.textContent = "Excluir";
      btnExcluir.disabled = estado.excluindoVariacaoIds.has(l.variacaoId);

      btnExcluir.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        if (estado.excluindoVariacaoIds.has(l.variacaoId)) return;
        estado.excluindoVariacaoIds.add(l.variacaoId);
        btnExcluir.disabled = true;

        try {
          await api(`/api/produtos/variacoes/${l.variacaoId}`, { method: "DELETE" });
          await carregarCatalogo();
          if (estado.usuario?.papel === "gerente") {
            await carregarRelatorios();
          }
        } catch (err) {
          alert(err.message || "Não foi possível excluir a variação.");
        } finally {
          estado.excluindoVariacaoIds.delete(l.variacaoId);
          btnExcluir.disabled = false;
        }
      });

      tdAcoes.appendChild(btnExcluir);
    }

    tr.append(tdProd, tdCor, tdNum, tdEst, tdAcoes);
    refs.tabelaGradeCorpo.appendChild(tr);
  }

  renderizarFichaProduto(estado.produtoSelecionadoId);
  definirEstado(refs.estoqueStatus, refs.estoqueLayout, "sucesso", "");
}

function selecionarVariacaoNoPedido(produtoId, cor, variacaoId) {
  refs.pedidoProduto.value = String(produtoId);
  sincronizarCoresPedido();
  refs.pedidoCor.value = cor;
  sincronizarNumeracoesPedido();
  refs.pedidoNumeracao.value = String(variacaoId);
  atualizarDisponivelPedido();
}

function sincronizarProdutosPedido() {
  const anteriores = refs.pedidoProduto.value;
  refs.pedidoProduto.textContent = "";

  const ativos = estado.catalogo.filter((p) => p.ativo && (p.variacoes || []).length > 0);
  for (const prod of ativos) {
    const opt = document.createElement("option");
    opt.value = String(prod.id);
    opt.textContent = `${prod.nome} (${moeda(prod.precoUnitario)})`;
    refs.pedidoProduto.appendChild(opt);
  }

  if (ativos.some((p) => String(p.id) === anteriores)) {
    refs.pedidoProduto.value = anteriores;
  }

  sincronizarCoresPedido();
}

function sincronizarCoresPedido() {
  const prodId = Number(refs.pedidoProduto.value);
  const prod = estado.catalogo.find((p) => p.id === prodId);
  const cores = Array.from(new Set((prod?.variacoes || []).map((v) => v.cor)));
  const corAnterior = refs.pedidoCor.value;

  refs.pedidoCor.textContent = "";
  for (const c of cores) {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c;
    refs.pedidoCor.appendChild(opt);
  }
  if (cores.includes(corAnterior)) {
    refs.pedidoCor.value = corAnterior;
  }

  sincronizarNumeracoesPedido();
}

function sincronizarNumeracoesPedido() {
  const prodId = Number(refs.pedidoProduto.value);
  const cor = refs.pedidoCor.value;
  const prod = estado.catalogo.find((p) => p.id === prodId);
  const vars = (prod?.variacoes || []).filter((v) => v.cor === cor);
  const numAnterior = refs.pedidoNumeracao.value;

  refs.pedidoNumeracao.textContent = "";
  for (const v of vars) {
    const opt = document.createElement("option");
    opt.value = String(v.id);
    opt.textContent = `Tam. ${v.numeracao} (Saldo: ${v.estoqueAtual})`;
    refs.pedidoNumeracao.appendChild(opt);
  }
  if (vars.some((v) => String(v.id) === numAnterior)) {
    refs.pedidoNumeracao.value = numAnterior;
  }

  atualizarDisponivelPedido();
}

function atualizarDisponivelPedido() {
  const varId = Number(refs.pedidoNumeracao.value);
  const linha = achatarVariacoes().find((l) => l.variacaoId === varId);
  const saldo = linha ? linha.estoqueAtual : 0;
  refs.pedidoDisponivel.value = `${saldo} un.`;
  refs.btnAdicionarItem.disabled = saldo <= 0;
}

function renderizarCarrinho() {
  if (estado.carrinho.length === 0) {
    refs.carrinhoVazio.classList.remove("oculto");
    refs.carrinhoConteudo.classList.add("oculto");
    return;
  }

  refs.carrinhoVazio.classList.add("oculto");
  refs.carrinhoConteudo.classList.remove("oculto");
  refs.carrinhoItens.textContent = "";

  let totalQtd = 0;
  let totalValor = 0;

  estado.carrinho.forEach((item, idx) => {
    totalQtd += item.quantidade;
    totalValor += item.quantidade * item.precoUnitario;

    const div = document.createElement("div");
    div.className = "linha-card";

    const info = document.createElement("div");
    const tit = document.createElement("strong");
    tit.textContent = `${item.produtoNome} — ${item.cor} / Tam. ${item.numeracao}`;
    const sub = document.createElement("div");
    sub.className = "linha-meta";
    sub.textContent = `${item.quantidade} x ${moeda(item.precoUnitario)} = ${moeda(item.quantidade * item.precoUnitario)}`;
    info.append(tit, sub);

    const btnRem = document.createElement("button");
    btnRem.type = "button";
    btnRem.className = "btn btn-secundario";
    btnRem.textContent = "Remover";
    btnRem.addEventListener("click", () => {
      estado.carrinho.splice(idx, 1);
      renderizarCarrinho();
    });

    div.append(info, btnRem);
    refs.carrinhoItens.appendChild(div);
  });

  refs.resumoQtdItens.textContent = String(totalQtd);
  refs.resumoValorTotal.textContent = moeda(totalValor);
  refs.caixaValorVenda.value = totalValor.toFixed(2);
  atualizarCaixa();
}

function renderizarPedidos() {
  refs.pedidosLista.textContent = "";

  if (estado.pedidos.length === 0) {
    definirEstado(refs.pedidosStatus, refs.pedidosLista, "vazio", "Nenhum pedido encontrado.");
    return;
  }

  for (const p of estado.pedidos) {
    const card = document.createElement("div");
    card.className = "linha-card";

    const esq = document.createElement("div");
    const tit = document.createElement("strong");
    tit.textContent = `Pedido #${p.id} — ${p.status}`;
    const sub = document.createElement("div");
    sub.className = "linha-meta";
    sub.textContent = `Vendedor: ${p.vendedor_nome} · Total: ${moeda(p.valor_total)} · Data: ${p.criado_em}`;
    esq.append(tit, sub);
    card.appendChild(esq);

    if (p.status === "confirmado") {
      const btnCanc = document.createElement("button");
      btnCanc.type = "button";
      btnCanc.className = "btn btn-perigo";
      btnCanc.textContent = "Cancelar Pedido";
      btnCanc.disabled = estado.cancelandoPedidoIds.has(p.id);

      btnCanc.addEventListener("click", async () => {
        if (estado.cancelandoPedidoIds.has(p.id)) return;
        estado.cancelandoPedidoIds.add(p.id);
        btnCanc.disabled = true;
        btnCanc.textContent = "Cancelando...";
        esconderFeedback(refs.pedidoFeedback);

        try {
          await api(`/api/pedidos/${p.id}/cancelar`, { method: "POST" });
          mostrarFeedback(refs.pedidoFeedback, "sucesso", `Pedido #${p.id} cancelado e estoque estornado.`);
          await Promise.all([carregarPedidos(), carregarCatalogo()]);
          if (estado.usuario?.papel === "gerente") {
            await carregarRelatorios();
          }
        } catch (err) {
          mostrarFeedback(refs.pedidoFeedback, "erro", err.message || "Falha ao cancelar pedido.");
        } finally {
          estado.cancelandoPedidoIds.delete(p.id);
          btnCanc.disabled = false;
          btnCanc.textContent = "Cancelar Pedido";
        }
      });

      card.appendChild(btnCanc);
    }

    refs.pedidosLista.appendChild(card);
  }

  definirEstado(refs.pedidosStatus, refs.pedidosLista, "sucesso", "");
}

function preencherSelectsGerente() {
  const prodAnt = refs.varProduto.value;
  refs.varProduto.textContent = "";
  for (const prod of estado.catalogo) {
    const opt = document.createElement("option");
    opt.value = String(prod.id);
    opt.textContent = `${prod.codigoSku} — ${prod.nome}`;
    refs.varProduto.appendChild(opt);
  }
  if (estado.catalogo.some((p) => String(p.id) === prodAnt)) {
    refs.varProduto.value = prodAnt;
  }

  const varAnt = refs.ajVariacao.value;
  refs.ajVariacao.textContent = "";
  for (const l of achatarVariacoes()) {
    const opt = document.createElement("option");
    opt.value = String(l.variacaoId);
    opt.textContent = `${l.produtoNome} — ${l.cor} / Tam. ${l.numeracao} (Atual: ${l.estoqueAtual})`;
    refs.ajVariacao.appendChild(opt);
  }
  if (achatarVariacoes().some((l) => String(l.variacaoId) === varAnt)) {
    refs.ajVariacao.value = varAnt;
  }
  sincronizarCamposAjuste();
}

function sincronizarCamposAjuste() {
  const varId = Number(refs.ajVariacao.value);
  const linha = achatarVariacoes().find((l) => l.variacaoId === varId);
  if (linha) {
    refs.ajEstoque.value = String(linha.estoqueAtual);
    refs.ajMinimo.value = String(linha.estoqueMinimo);
  }
}

function renderizarRelatorios() {
  refs.relVendasLista.textContent = "";
  if (estado.vendas.length === 0) {
    definirEstado(refs.relVendasStatus, refs.relVendasLista, "vazio", "Nenhuma venda confirmada.");
  } else {
    for (const v of estado.vendas) {
      const card = document.createElement("div");
      card.className = "linha-card";
      const nome = document.createElement("strong");
      nome.textContent = v.vendedor_nome;
      const info = document.createElement("span");
      info.textContent = `${v.total_pedidos_confirmados} pedidos · ${moeda(v.valor_total_vendido)}`;
      card.append(nome, info);
      refs.relVendasLista.appendChild(card);
    }
    definirEstado(refs.relVendasStatus, refs.relVendasLista, "sucesso", "");
  }

  refs.relEstoqueLista.textContent = "";
  if (estado.estoqueBaixo.length === 0) {
    definirEstado(refs.relEstoqueStatus, refs.relEstoqueLista, "vazio", "Nenhuma variação em estoque baixo.");
  } else {
    for (const item of estado.estoqueBaixo) {
      const card = document.createElement("div");
      card.className = "linha-card";
      const nome = document.createElement("strong");
      nome.textContent = `${item.produto_nome} (${item.cor} · Tam. ${item.numeracao})`;
      const saldo = document.createElement("span");
      saldo.textContent = `Estoque: ${item.estoque_atual} / Mín: ${item.estoque_minimo}`;
      card.append(nome, saldo);
      refs.relEstoqueLista.appendChild(card);
    }
    definirEstado(refs.relEstoqueStatus, refs.relEstoqueLista, "sucesso", "");
  }
}

async function carregarCatalogo() {
  definirEstado(refs.estoqueStatus, refs.estoqueLayout, "carregando", "Carregando catálogo e grade...");
  definirEstado(refs.dashGradeStatus, refs.dashGradeLista, "carregando", "Carregando grade...");

  try {
    const dados = await api("/api/produtos");
    estado.catalogo = dados.produtos || [];
    preencherFiltroCores();
    renderizarEstoque();
    sincronizarProdutosPedido();
    if (estado.usuario?.papel === "gerente") {
      preencherSelectsGerente();
    }
    atualizarKpis();
    renderizarDashboardListas();
  } catch (err) {
    const msg = err.message || "Erro ao carregar catálogo.";
    definirEstado(refs.estoqueStatus, refs.estoqueLayout, "erro", msg);
    definirEstado(refs.dashGradeStatus, refs.dashGradeLista, "erro", msg);
  }
}

async function carregarPedidos() {
  definirEstado(refs.pedidosStatus, refs.pedidosLista, "carregando", "Carregando pedidos...");
  definirEstado(refs.dashPedidosStatus, refs.dashPedidosLista, "carregando", "Carregando pedidos...");

  try {
    const dados = await api("/api/pedidos");
    estado.pedidos = dados.pedidos || [];
    renderizarPedidos();
    atualizarKpis();
    renderizarDashboardListas();
  } catch (err) {
    const msg = err.message || "Erro ao carregar pedidos.";
    definirEstado(refs.pedidosStatus, refs.pedidosLista, "erro", msg);
    definirEstado(refs.dashPedidosStatus, refs.dashPedidosLista, "erro", msg);
  }
}

async function carregarRelatorios() {
  if (estado.usuario?.papel !== "gerente") return;

  definirEstado(refs.relVendasStatus, refs.relVendasLista, "carregando", "Carregando vendas...");
  definirEstado(refs.relEstoqueStatus, refs.relEstoqueLista, "carregando", "Carregando alertas...");

  try {
    const [resVendas, resEstoque] = await Promise.all([
      api("/api/relatorios/vendas-por-vendedor"),
      api("/api/relatorios/estoque-baixo"),
    ]);
    estado.vendas = resVendas.vendas || [];
    estado.estoqueBaixo = resEstoque.itens || [];
    renderizarRelatorios();
    atualizarKpis();
  } catch (err) {
    const msg = err.message || "Erro ao carregar relatórios.";
    definirEstado(refs.relVendasStatus, refs.relVendasLista, "erro", msg);
    definirEstado(refs.relEstoqueStatus, refs.relEstoqueLista, "erro", msg);
  }
}

async function carregarTudo() {
  const tarefas = [carregarCatalogo(), carregarPedidos()];
  if (estado.usuario?.papel === "gerente") {
    tarefas.push(carregarRelatorios());
  }
  await Promise.all(tarefas);
}

function atualizarCaixa() {
  const venda = Number(refs.caixaValorVenda.value || 0);
  const recebido = Number(refs.caixaValorRecebido.value || 0);
  const troco = estado.formaPagamento === "Dinheiro" ? Math.max(0, recebido - venda) : 0;

  refs.caixaFormaTexto.textContent = estado.formaPagamento;
  refs.caixaVendaTexto.textContent = moeda(venda);
  refs.caixaTrocoTexto.textContent = moeda(troco);
}

// Navegação
for (const item of refs.navItens) {
  item.addEventListener("click", () => irParaTela(item.dataset.tela));
}

for (const gatilho of document.querySelectorAll("[data-ir-tela]")) {
  gatilho.addEventListener("click", () => irParaTela(gatilho.dataset.irTela));
}

/**
 * Alterna entre o painel de login e o de cadastro (as duas telas vivem na mesma caixa).
 *
 * @param {"login"|"cadastro"} qual painel que deve ficar visível
 * @returns {void}
 */
function mostrarPainelEntrada(qual) {
  const cadastro = qual === "cadastro";
  refs.painelEntrar.classList.toggle("oculto", cadastro);
  refs.painelCadastro.classList.toggle("oculto", !cadastro);
  esconderFeedback(refs.loginFeedback);
  esconderFeedback(refs.cadFeedback);
  (cadastro ? refs.cadNome : refs.loginEmail).focus();
}

/**
 * Faz login na API, guarda a sessão e carrega as telas.
 * O papel (vendedor ou gerente) vem do token emitido pelo servidor; a tela apenas o exibe.
 *
 * @param {string} email e-mail digitado
 * @param {string} senha senha digitada
 * @returns {Promise<void>}
 * @throws {Error} com a mensagem devolvida pela API (ex.: credenciais inválidas)
 */
async function entrar(email, senha) {
  const dados = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, senha }),
  });
  salvarSessao(dados.token, dados.usuario);
  atualizarSessaoUI();
  await carregarTudo();
}

refs.btnIrCadastro.addEventListener("click", () => mostrarPainelEntrada("cadastro"));
refs.btnIrLogin.addEventListener("click", () => mostrarPainelEntrada("login"));

refs.formLogin.addEventListener("submit", async (e) => {
  e.preventDefault();
  // Proteção contra clique duplo: ignora novo envio enquanto um está em andamento.
  if (estado.enviandoLogin) return;

  estado.enviandoLogin = true;
  refs.btnLogin.disabled = true;
  refs.btnLogin.textContent = "Entrando...";
  esconderFeedback(refs.loginFeedback);

  try {
    await entrar(refs.loginEmail.value.trim(), refs.loginSenha.value);
    refs.formLogin.reset();
  } catch (err) {
    mostrarFeedback(refs.loginFeedback, "erro", err.message || "Falha no login.");
  } finally {
    estado.enviandoLogin = false;
    refs.btnLogin.disabled = false;
    refs.btnLogin.textContent = "Acessar";
  }
});

refs.formCadastro.addEventListener("submit", async (e) => {
  e.preventDefault();
  // Proteção contra clique duplo: sem isto, dois cliques criariam duas requisições seguidas.
  if (estado.enviandoCadastro) return;

  estado.enviandoCadastro = true;
  refs.btnCadastro.disabled = true;
  refs.btnCadastro.textContent = "Criando conta...";
  esconderFeedback(refs.cadFeedback);

  const email = refs.cadEmail.value.trim();
  const senha = refs.cadSenha.value;
  let contaCriada = false;

  try {
    // O corpo leva só nome, e-mail e senha: o papel é definido pelo servidor (sempre vendedor).
    await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ nome: refs.cadNome.value.trim(), email, senha }),
    });
    contaCriada = true;
    await entrar(email, senha);
    refs.formCadastro.reset();
    mostrarPainelEntrada("login"); // deixa o painel de login pronto para quando a pessoa sair
  } catch (err) {
    const mensagem = contaCriada
      ? "Conta criada, mas não foi possível entrar automaticamente. Volte e faça o login."
      : err.message || "Falha ao criar a conta.";
    mostrarFeedback(refs.cadFeedback, "erro", mensagem);
  } finally {
    estado.enviandoCadastro = false;
    refs.btnCadastro.disabled = false;
    refs.btnCadastro.textContent = "Criar conta";
  }
});

refs.btnSair.addEventListener("click", () => {
  limparSessao();
  atualizarSessaoUI();
});

// Atualizações e Filtros
refs.btnAtualizarDashboard.addEventListener("click", carregarTudo);
refs.btnAtualizarEstoque.addEventListener("click", carregarCatalogo);
refs.btnAtualizarPedidos.addEventListener("click", carregarPedidos);
refs.btnAtualizarRelatorios.addEventListener("click", carregarRelatorios);

refs.filtroBusca.addEventListener("input", renderizarEstoque);
refs.filtroCategoria.addEventListener("change", renderizarEstoque);
refs.filtroCor.addEventListener("change", renderizarEstoque);

// Pedido com cor e numeração
refs.pedidoProduto.addEventListener("change", sincronizarCoresPedido);
refs.pedidoCor.addEventListener("change", sincronizarNumeracoesPedido);
refs.pedidoNumeracao.addEventListener("change", atualizarDisponivelPedido);

refs.formAdicionarItem.addEventListener("submit", (e) => {
  e.preventDefault();
  esconderFeedback(refs.pedidoFeedback);

  const varId = Number(refs.pedidoNumeracao.value);
  const qtd = Number(refs.pedidoQuantidade.value);
  const linha = achatarVariacoes().find((l) => l.variacaoId === varId);

  if (!linha || !Number.isInteger(qtd) || qtd <= 0) {
    mostrarFeedback(refs.pedidoFeedback, "erro", "Selecione cor, numeração e quantidade válida.");
    return;
  }

  const existente = estado.carrinho.find((c) => c.variacaoId === varId);
  const novaQtd = (existente ? existente.quantidade : 0) + qtd;

  if (novaQtd > linha.estoqueAtual) {
    mostrarFeedback(
      refs.pedidoFeedback,
      "erro",
      `Saldo insuficiente (${linha.estoqueAtual} un. disponíveis para ${linha.cor} / Tam. ${linha.numeracao}).`
    );
    return;
  }

  if (existente) {
    existente.quantidade = novaQtd;
  } else {
    estado.carrinho.push({
      variacaoId: linha.variacaoId,
      produtoNome: linha.produtoNome,
      cor: linha.cor,
      numeracao: linha.numeracao,
      precoUnitario: linha.precoUnitario,
      quantidade: qtd,
    });
  }

  refs.pedidoQuantidade.value = "1";
  renderizarCarrinho();
});

refs.btnLimparCarrinho.addEventListener("click", () => {
  estado.carrinho = [];
  esconderFeedback(refs.pedidoFeedback);
  renderizarCarrinho();
});

refs.btnFinalizarPedido.addEventListener("click", async () => {
  if (estado.enviandoPedido || estado.carrinho.length === 0) return;

  estado.enviandoPedido = true;
  refs.btnFinalizarPedido.disabled = true;
  refs.btnFinalizarPedido.textContent = "Finalizando...";
  esconderFeedback(refs.pedidoFeedback);

  try {
    const itens = estado.carrinho.map((c) => ({
      variacaoId: c.variacaoId,
      quantidade: c.quantidade,
    }));
    const criado = await api("/api/pedidos", {
      method: "POST",
      body: JSON.stringify({ itens }),
    });

    estado.carrinho = [];
    renderizarCarrinho();
    mostrarFeedback(
      refs.pedidoFeedback,
      "sucesso",
      `Pedido #${criado.id} confirmado (${moeda(criado.valorTotal)}).`
    );

    await Promise.all([carregarPedidos(), carregarCatalogo()]);
    if (estado.usuario?.papel === "gerente") {
      await carregarRelatorios();
    }
  } catch (err) {
    mostrarFeedback(refs.pedidoFeedback, "erro", err.message || "Erro ao finalizar pedido.");
  } finally {
    estado.enviandoPedido = false;
    refs.btnFinalizarPedido.disabled = false;
    refs.btnFinalizarPedido.textContent = "Finalizar Pedido";
  }
});

// Cadastros e Grade (Gerente)
refs.formNovoProduto.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (estado.enviandoProduto) return;

  estado.enviandoProduto = true;
  refs.btnSalvarProduto.disabled = true;
  refs.btnSalvarProduto.textContent = "Salvando...";
  esconderFeedback(refs.cadProdutoFeedback);

  const fd = new FormData(refs.formNovoProduto);

  try {
    await api("/api/produtos", {
      method: "POST",
      body: JSON.stringify({
        codigoSku: String(fd.get("codigoSku") || ""),
        nome: String(fd.get("nome") || ""),
        categoria: String(fd.get("categoria") || ""),
        precoUnitario: Number(fd.get("precoUnitario")),
        variacaoInicial: {
          cor: String(fd.get("cor") || ""),
          numeracao: String(fd.get("numeracao") || ""),
          estoqueAtual: Number(fd.get("estoqueAtual")),
          estoqueMinimo: Number(fd.get("estoqueMinimo")),
        },
      }),
    });

    refs.formNovoProduto.reset();
    mostrarFeedback(refs.cadProdutoFeedback, "sucesso", "Produto e variação inicial cadastrados.");
    await Promise.all([carregarCatalogo(), carregarRelatorios()]);
  } catch (err) {
    mostrarFeedback(refs.cadProdutoFeedback, "erro", err.message || "Erro ao cadastrar produto.");
  } finally {
    estado.enviandoProduto = false;
    refs.btnSalvarProduto.disabled = false;
    refs.btnSalvarProduto.textContent = "Cadastrar Produto";
  }
});

refs.formNovaVariacao.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (estado.enviandoVariacao) return;

  estado.enviandoVariacao = true;
  refs.btnAdicionarVariacao.disabled = true;
  refs.btnAdicionarVariacao.textContent = "Adicionando...";
  esconderFeedback(refs.varFeedback);

  const fd = new FormData(refs.formNovaVariacao);
  const produtoId = Number(refs.varProduto.value);

  try {
    await api(`/api/produtos/${produtoId}/variacoes`, {
      method: "POST",
      body: JSON.stringify({
        cor: String(fd.get("cor") || ""),
        numeracao: String(fd.get("numeracao") || ""),
        estoqueAtual: Number(fd.get("estoqueAtual")),
        estoqueMinimo: Number(fd.get("estoqueMinimo")),
      }),
    });

    refs.formNovaVariacao.reset();
    mostrarFeedback(refs.varFeedback, "sucesso", "Nova variação de cor e numeração adicionada.");
    await Promise.all([carregarCatalogo(), carregarRelatorios()]);
  } catch (err) {
    mostrarFeedback(refs.varFeedback, "erro", err.message || "Erro ao adicionar variação.");
  } finally {
    estado.enviandoVariacao = false;
    refs.btnAdicionarVariacao.disabled = false;
    refs.btnAdicionarVariacao.textContent = "Adicionar Variação";
  }
});

refs.ajVariacao.addEventListener("change", sincronizarCamposAjuste);

refs.formAjusteVariacao.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (estado.enviandoAjuste) return;

  estado.enviandoAjuste = true;
  refs.btnSalvarAjuste.disabled = true;
  refs.btnSalvarAjuste.textContent = "Salvando...";
  esconderFeedback(refs.ajFeedback);

  const variacaoId = Number(refs.ajVariacao.value);
  const estoqueAtual = Number(refs.ajEstoque.value);
  const estoqueMinimo = Number(refs.ajMinimo.value);

  try {
    await api(`/api/produtos/variacoes/${variacaoId}/estoque`, {
      method: "PATCH",
      body: JSON.stringify({ estoqueAtual, estoqueMinimo }),
    });
    mostrarFeedback(refs.ajFeedback, "sucesso", "Estoque da variação atualizado.");
    await Promise.all([carregarCatalogo(), carregarRelatorios()]);
  } catch (err) {
    mostrarFeedback(refs.ajFeedback, "erro", err.message || "Erro ao ajustar estoque.");
  } finally {
    estado.enviandoAjuste = false;
    refs.btnSalvarAjuste.disabled = false;
    refs.btnSalvarAjuste.textContent = "Salvar Ajuste";
  }
});

// Caixa
for (const btn of refs.pgtoBotoes) {
  btn.addEventListener("click", () => {
    estado.formaPagamento = btn.dataset.pgto;
    for (const b of refs.pgtoBotoes) {
      b.classList.toggle("ativo", b === btn);
    }
    atualizarCaixa();
  });
}

refs.caixaValorVenda.addEventListener("input", atualizarCaixa);
refs.caixaValorRecebido.addEventListener("input", atualizarCaixa);

// Inicialização
restaurarSessao();
atualizarSessaoUI();
renderizarCarrinho();
atualizarCaixa();
if (estado.token) {
  carregarTudo();
}