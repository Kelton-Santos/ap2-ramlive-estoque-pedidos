# Ramlive — Estoque por Grade e Pedidos

Aplicação web completa (front-end, API REST em Node.js/Express, SQLite e segurança com JWT) para uma loja de calçados e confecções, desenvolvida como **AP2** da disciplina *Linguagens e Tecnologias para Desenvolvimento Web*. O tema é diferente do sistema de votação visto em aula e do sistema de hotelaria do Estágio II.

**Autor:** Kelton Santos ([@Kelton-Santos](https://github.com/Kelton-Santos))

---

## 1. O que o sistema faz e a regra principal

O Ramlive controla o estoque de produtos por **grade** (cada produto tem variações de **cor** e **numeração**, cada uma com o seu saldo e o seu estoque mínimo) e registra os **pedidos** dos vendedores. Cada pedido baixa o estoque das variações vendidas, e o cancelamento devolve as quantidades. O gerente cadastra produtos e variações, ajusta saldos e acompanha relatórios de vendas e de reposição. A ideia nasceu do problema real de uma loja que usa um sistema legado em modo texto, sem controle de estoque por cor e numeração.

> **Regra principal:** um pedido não aceita quantidade acima do estoque da variação (cor e numeração). O servidor recusa com **409**, mesmo que a tela deixe passar, e o cancelamento estorna o saldo.

---

## 2. Atores e casos de uso

| Ator | Pode fazer |
|---|---|
| **Visitante** | Criar uma conta de vendedor e entrar no sistema |
| **Vendedor** | Consultar o catálogo e a grade; montar e finalizar pedidos; ver e cancelar **apenas os próprios** pedidos |
| **Gerente** | Tudo o que o vendedor faz, mais: ver e cancelar pedidos de qualquer vendedor; cadastrar produtos e variações; ajustar estoque; excluir variações sem histórico; consultar relatórios e o dashboard gerencial |

Casos de uso principais: *entrar*, *criar conta*, *consultar grade*, *registrar pedido*, *cancelar pedido*, *cadastrar produto e variação*, *ajustar estoque*, *excluir variação*, *consultar relatório de vendas por vendedor*, *consultar relatório de estoque mínimo com sugestão de reposição*.

---

## 3. Estrutura do projeto

```text
ap2-ramlive-estoque-pedidos/
├── src/
│   ├── app.js                  # Express: helmet, CORS, arquivos estáticos, rotas e erros
│   ├── server.js               # Bootstrap: valida o banco e sobe o servidor
│   ├── config/                 # env.js (variáveis) e database.js (SQLite e esquema)
│   ├── database/seed.js        # Dados de demonstração
│   ├── errors/ErroDominio.js   # Erro de regra com status HTTP
│   ├── middlewares/            # Autenticação JWT, papel, rate limit e erros
│   ├── routes/                 # HTTP: auth, produtos, pedidos, relatorios, dashboard
│   ├── services/               # Regras de negócio
│   ├── repositories/           # SQL parametrizado (JOIN, agregações, transações)
│   └── public/                 # Front-end: index.html, styles.css e app.js
├── tests/                      # Testes automatizados (node:test)
├── .env.example                # Variáveis de ambiente (sem valores)
├── .gitignore
├── package.json
└── README.md
```

O fluxo é sempre **rotas → serviços → repositórios**:

- **Rotas** recebem a requisição, validam a entrada e delegam ao serviço. Não contêm SQL nem regra de negócio.
- **Serviços** aplicam as regras e traduzem violações em erros com status HTTP (`ErroDominio`). Não contêm SQL.
- **Repositórios** executam todo o SQL, sempre parametrizado.
- O **middleware de erros** (`src/middlewares/error.middleware.js`) converte qualquer erro em JSON `{ "erro": "mensagem" }` e não expõe detalhes internos em falhas 500.

---

## 4. Como instalar e rodar

Requisitos: **Node.js 18 ou superior** (testado com Node 22 e 24).

```powershell
# 1) Instalar dependências
npm install

# 2) Criar o arquivo de ambiente e preencher o JWT_SECRET (ver seção 5)
Copy-Item .env.example .env

# 3) Criar o banco e popular com dados de demonstração
npm run seed

# 4) Subir o servidor
npm start
```

No Linux ou macOS, troque o passo 2 por `cp .env.example .env`.

Abra **http://localhost:3000** no navegador. O banco (`data/ramlive.db`) é criado automaticamente, e o `npm run seed` pode ser repetido sem duplicar registros. Para rodar os testes: `npm test`.

---

## 5. Variáveis de ambiente

Definidas no `.env` (não versionado). O `.env.example` lista as chaves **sem valores**.

| Variável | Obrigatória | Descrição |
|---|---|---|
| `PORT` | Não | Porta HTTP do servidor. Padrão: `3000` |
| `JWT_SECRET` | **Sim** | Chave que assina os tokens JWT. Sem ela (ou com menos de 8 caracteres) o servidor **não inicia** |
| `DB_PATH` | Não | Caminho do arquivo SQLite. Padrão: `./data/ramlive.db` |

Para gerar um `JWT_SECRET` forte:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## 6. Usuários de teste

Criados pelo `npm run seed`:

| Papel | E-mail | Senha |
|---|---|---|
| Gerente | `carlos.gerente@ramlive.local` | `Gerente@123` |
| Vendedor | `luana.vendedora@ramlive.local` | `Vendedor@123` |

Contas novas criadas pela tela ("Criar conta de vendedor") são **sempre vendedor**. O papel de gerente existe apenas pelo seed.

O seed também cria 2 produtos (um tênis e uma camiseta) com 5 variações de cor e numeração, incluindo saldos baixo e zerado para exercitar os alertas, e 2 pedidos de exemplo (um confirmado e um cancelado).

---

## 7. Contrato da API

Todas as respostas de erro têm o formato `{ "erro": "mensagem" }`. As rotas protegidas exigem o cabeçalho `Authorization: Bearer <token>`, obtido no login. Rotas `/api` inexistentes respondem **404**.

| Método | Rota | Papel exigido | Status possíveis | Descrição |
|---|---|---|---|---|
| GET | `/api/health` | público | 200 | Verifica se o servidor está no ar |
| POST | `/api/auth/register` | público | 201, 400, 409, 429 | Cria conta de vendedor (nome, e-mail, senha) |
| POST | `/api/auth/login` | público | 200, 400, 401, 429 | Autentica e devolve o token JWT e os dados do usuário |
| GET | `/api/produtos` | vendedor ou gerente | 200, 401 | Catálogo com as variações (cor e numeração) |
| POST | `/api/produtos` | gerente | 201, 400, 401, 403, 409 | Cadastra produto, com variação inicial opcional |
| POST | `/api/produtos/:id/variacoes` | gerente | 201, 400, 401, 403, 404, 409 | Adiciona uma variação (cor e numeração) a um produto |
| PATCH | `/api/produtos/variacoes/:id/estoque` | gerente | 200, 400, 401, 403, 404 | Ajusta estoque atual e mínimo de uma variação |
| DELETE | `/api/produtos/variacoes/:variacaoId` | gerente | 204, 400, 401, 403, 404, 409 | Exclui variação que nunca foi vendida |
| GET | `/api/pedidos` | vendedor (só os seus) ou gerente (todos) | 200, 401 | Lista pedidos |
| GET | `/api/pedidos/:id` | dono do pedido ou gerente | 200, 400, 401, 403, 404 | Detalha um pedido com seus itens |
| POST | `/api/pedidos` | vendedor ou gerente | 201, 400, 401, 404, 409 | Registra pedido; recusa quantidade acima do estoque (409) |
| POST | `/api/pedidos/:id/cancelar` | dono do pedido ou gerente | 200, 400, 401, 403, 404, 409 | Cancela e devolve o estoque; cancelar duas vezes dá 409 |
| GET | `/api/relatorios/vendas-por-vendedor` | gerente | 200, 401, 403 | Pedidos confirmados e valor vendido por vendedor |
| GET | `/api/relatorios/estoque-minimo` | gerente | 200, 401, 403 | Variações no mínimo ou abaixo, com sugestão de reposição |
| GET | `/api/relatorios/dashboard` | gerente | 200, 401, 403 | Vendas e pedidos do dia, ticket médio, alertas, top 3 vendedores e série de 7 dias |

Significado dos status: **400** entrada inválida; **401** sem token ou token inválido; **403** papel sem permissão ou recurso de outro usuário; **404** recurso inexistente; **409** conflito com uma regra de negócio; **429** limite de tentativas excedido.

Exemplo de corpo para `POST /api/pedidos`:

```json
{ "itens": [ { "variacaoId": 1, "quantidade": 2 } ] }
```

---

## 8. Modelo de dados

```text
usuarios (1) ──< pedidos (1) ──< itens_pedido >── (1) variacoes_produto >── (1) produtos
```

| Tabela | Colunas principais | Restrições |
|---|---|---|
| `usuarios` | id, nome, email, senha_hash, papel | PK; `email` **UNIQUE**; `papel` **CHECK** (`vendedor` ou `gerente`); todas `NOT NULL` |
| `produtos` | id, codigo_sku, nome, categoria, preco_unitario, ativo | PK; `codigo_sku` **UNIQUE**; `categoria` **CHECK** (`calcados` ou `confeccoes`); `preco_unitario` **CHECK** > 0 |
| `variacoes_produto` | id, produto_id, cor, numeracao, estoque_atual, estoque_minimo | PK; FK `produto_id` (`ON DELETE RESTRICT`); **UNIQUE** (`produto_id`, `cor`, `numeracao`); `estoque_atual` **CHECK** >= 0 |
| `pedidos` | id, vendedor_id, status, valor_total, criado_em | PK; FK `vendedor_id` (`RESTRICT`); `status` **CHECK** (`confirmado` ou `cancelado`); `valor_total` **CHECK** >= 0 |
| `itens_pedido` | id, pedido_id, variacao_id, quantidade, preco_unitario | PK; FK `pedido_id` (`CASCADE`) e `variacao_id` (`RESTRICT`); **UNIQUE** (`pedido_id`, `variacao_id`); `quantidade` **CHECK** > 0 |

**Qual restrição protege qual regra:**

| Regra | Restrição no banco |
|---|---|
| Estoque nunca fica negativo, nem com duas vendas simultâneas | `CHECK (estoque_atual >= 0)` e `UPDATE ... WHERE estoque_atual >= ?` |
| Não existem duas variações iguais (cor e numeração) no mesmo produto | `UNIQUE (produto_id, cor, numeracao)` |
| Variação já vendida não pode ser apagada | `FOREIGN KEY ... ON DELETE RESTRICT` em `itens_pedido.variacao_id` |
| Não existem dois usuários com o mesmo e-mail | `UNIQUE (email)` |
| SKU não se repete | `UNIQUE (codigo_sku)` |
| O papel só pode ser vendedor ou gerente | `CHECK (papel IN ...)` |
| Item de pedido tem quantidade positiva e uma linha por variação | `CHECK (quantidade > 0)` e `UNIQUE (pedido_id, variacao_id)` |

O preço fica gravado em `itens_pedido.preco_unitario`, para que o histórico não mude se o produto for reajustado. As chaves estrangeiras são ativadas em cada conexão (`PRAGMA foreign_keys = ON`).

**Consultas com JOIN e agregação** (todas parametrizadas): pedidos com o nome do vendedor (`pedidos.repository.js`); itens com variação e produto (`pedidos.repository.js`); vendas por vendedor com `COUNT`, `SUM` e `GROUP BY` (`relatorios.repository.js`); dashboard com agregações condicionais, ranking e uma CTE recursiva para a série de 7 dias (`dashboard.repository.js`).

---

## 9. Regras de negócio e onde estão

| # | Regra | Arquivo | Resposta |
|---|---|---|---|
| 1 | Pedido não aceita quantidade acima do estoque; verificação, baixa e gravação na **mesma transação** | `src/services/pedidos.service.js` (`criarPedido`) e `src/repositories/pedidos.repository.js` (`baixarEstoque`) | 409 |
| 2 | Produto inativo não pode ser vendido | `src/services/pedidos.service.js` (`criarPedido`) | 409 |
| 3 | Itens repetidos da mesma variação são somados antes da checagem de estoque | `src/services/pedidos.service.js` (`criarPedido`) | — |
| 4 | Cancelar devolve o estoque, de forma atômica; pedido já cancelado não pode ser cancelado de novo | `src/services/pedidos.service.js` (`cancelarPedido`) e `src/repositories/pedidos.repository.js` (`marcarPedidoCancelado`) | 409 |
| 5 | Vendedor só vê, detalha e cancela os próprios pedidos (gerente vê todos) | `src/services/pedidos.service.js` (`exigirDonoOuGerente`) | 403 |
| 6 | Variação duplicada (mesma cor e numeração no produto) é recusada | `src/services/produtos.service.js` (`adicionarVariacaoAoProduto`) | 409 |
| 7 | Variação com histórico de pedidos não pode ser excluída | `src/services/produtos.service.js` (`excluirVariacao`) | 409 |
| 8 | Estoque atual e mínimo não podem ser negativos | `src/routes/produtos.routes.js` e `src/services/produtos.service.js` (`ajustarEstoque`) | 400 |
| 9 | E-mail é único e todo cadastro público nasce como vendedor | `src/services/auth.service.js` (`registrarUsuario`) | 409 |
| 10 | Relatórios e dashboard só para o gerente; pedidos cancelados não entram nos totais | `src/services/dashboard.service.js`, `src/services/relatorios.service.js` e `src/repositories/*` | 403 |
| 11 | Sugestão de reposição: repor até o dobro do estoque mínimo | `src/services/relatorios.service.js` (`gerarRelatorioEstoqueMinimo`) | — |

---

## 10. Medidas de segurança

| Medida | Onde |
|---|---|
| Senha guardada com **hash bcrypt** (nunca em texto puro) | `src/services/auth.service.js`, `src/database/seed.js` |
| **JWT** (HS256, expira em 8 h) com o algoritmo fixado na emissão e na verificação | `src/services/auth.service.js`, `src/middlewares/auth.middleware.js` |
| **Dois papéis** (vendedor e gerente) e rotas protegidas por papel | `src/middlewares/role.middleware.js`, `src/routes/*.js` |
| **IDOR**: o dono do pedido é conferido no servidor, e o id do usuário vem do token, nunca do corpo | `src/services/pedidos.service.js`, `src/routes/pedidos.routes.js` |
| **Rate limit** no login (10 por 15 min) e no cadastro (20 por hora), por IP | `src/middlewares/rateLimit.middleware.js` |
| **Helmet** (cabeçalhos HTTP de proteção) | `src/app.js` |
| **CORS restrito** às origens locais e aos métodos usados | `src/app.js` |
| **SQL parametrizado** em todas as consultas (sem concatenação) | `src/repositories/*.js` |
| **Validação** de tipo, formato e faixa de toda entrada, no servidor | `src/routes/*.js`, `src/services/*.js` |
| O papel no cadastro é fixo (`vendedor`): o corpo da requisição nunca o define | `src/routes/auth.routes.js`, `src/services/auth.service.js` |
| Login não revela se o e-mail existe (mensagem genérica e comparação de hash sempre executada) | `src/services/auth.service.js` |
| Dados da API exibidos com **`textContent`** (nunca `innerHTML`) e proteção contra clique duplo | `src/public/app.js` |
| Segredos fora do código (`.env`); sem `JWT_SECRET` o servidor não inicia | `src/config/env.js`, `.env.example`, `.gitignore` |
| Erros 500 não expõem detalhes internos; limite de 100 KB no corpo das requisições | `src/middlewares/error.middleware.js`, `src/app.js` |

---

## 11. Testes

```powershell
npm test
```

São **19 testes automatizados** (`node:test`), executados em um banco SQLite temporário, sem tocar no banco de desenvolvimento:

| Arquivo | O que cobre |
|---|---|
| `tests/regras-de-negocio.test.js` | Corrida de estoque (duas vendas do último par: uma passa, a outra recebe 409); IDOR em leitura e cancelamento; estorno e cancelamento duplo; consolidação de itens repetidos; 404 e 409; indicadores do dashboard (zeros, ticket médio, ranking, série de 7 dias e fuso local) |
| `tests/auth.test.js` | Cadastro (201, 400, 409), papel sempre vendedor, hash bcrypt, login, mensagem igual para senha errada e e-mail inexistente, limite de tentativas (429) |
| `tests/relatorios.test.js` | Soma de pedidos confirmados por vendedor, ordenação e proteção por papel (401, 403 e 200) |

---

## 12. Roteiro de demonstração

1. Entre como **gerente** e veja o dashboard, a grade em **Estoque** e os relatórios.
2. Em **Novo Pedido**, escolha produto, cor e numeração, adicione ao carrinho e finalize. O estoque baixa.
3. Tente um pedido com quantidade acima do saldo: a tela avisa, e o servidor também recusa (409).
4. Cancele o pedido: o estoque volta, e cancelar de novo é recusado.
5. Saia, entre como **vendedor**: os menus de gerente não aparecem, e a lista mostra só os pedidos dele.

---

## 13. Fluxo de trabalho no Git

O repositório usa a branch `develop` para integração e branches `feature/...`, `fix/...`, `test/...` e `docs/...` para cada mudança, integradas por **Pull Request**. As mensagens seguem o padrão **Conventional Commits** (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`). A versão entregue está na branch `main` e marcada com a tag `ap2-entrega`.

---

## 14. Limitações conhecidas e o que ficou de fora

- **Pagamento, caixa e troco** foram retirados do escopo: não há endpoint nem tela para isso.
- **Dashboard na interface:** a tela inicial calcula os indicadores no navegador a partir dos pedidos e do catálogo. O endpoint `GET /api/relatorios/dashboard` (vendas do dia, ticket médio, ranking e série de 7 dias) está disponível e testado na API, mas ainda não é consumido pela interface.
- **Produtos:** o CRUD completo existe para as **variações** da grade (criar, listar, ajustar e excluir). Editar ou desativar um **produto** não foi implementado.
- `cadastrarProdutoComVariacao` faz dois inserts sem transação: se o segundo falhar, o produto fica sem variação.
- **Gerente** só existe pelo seed; não há tela para promover usuários.
- **Sessão:** o token JWT (8 h) fica no `sessionStorage`; não há renovação nem revogação de token, recuperação de senha ou confirmação de e-mail.
- **Datas:** o banco guarda `criado_em` em UTC, e a lista de pedidos o exibe como armazenado. O "hoje" do dashboard usa o fuso do servidor.
- **SQLite** em arquivo único, com uma conexão por operação, é adequado a esta escala. Para produção, seria preciso um banco cliente-servidor e um limitador de requisições com armazenamento compartilhado.
- **Listas sem paginação** (catálogo e pedidos).
- **Front-end** em um único arquivo (`src/public/app.js`), sem framework e sem testes automatizados de interface. As rotas de produtos ainda não têm testes automatizados.
- Não implementados: emissão fiscal, curva ABC, crediário, metas e cadastro de fornecedores.