// Configura a aplicacao Express, middlewares de seguranca, arquivos estaticos, rotas e erros.
// Camada: Aplicacao HTTP (Express).

const path = require("path");
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");

const authRoutes = require("./routes/auth.routes");
const produtosRoutes = require("./routes/produtos.routes");
const pedidosRoutes = require("./routes/pedidos.routes");
const relatoriosRoutes = require("./routes/relatorios.routes");
const { tratarErro } = require("./middlewares/error.middleware");
const dashboardRoutes = require("./routes/dashboard.routes");

const app = express();

// Helmet adiciona cabeçalhos HTTP de proteção (ex.: X-Content-Type-Options, frameguard).
app.use(helmet());

// Restringe origem às portas locais esperadas da aplicação durante o desenvolvimento/avaliação.
app.use(
  cors({
    origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
    methods: ["GET", "POST", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "100kb" }));

// Serve o front-end estático diretamente pelo Express.
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/produtos", produtosRoutes);
app.use("/api/pedidos", pedidosRoutes);
// O dashboard fica antes de /api/relatorios para não depender do roteador genérico de relatórios.
app.use("/api/relatorios/dashboard", dashboardRoutes);
app.use("/api/relatorios", relatoriosRoutes);

// Retorna 404 padronizado para rotas de API inexistentes.
app.use("/api", (_req, res) => {
  res.status(404).json({ erro: "Rota não encontrada." });
});

// Middleware centralizado de tratamento de erros (sempre por último).
app.use(tratarErro);

module.exports = app;