import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createProxyMiddleware } from "http-proxy-middleware";
import { SERVICES } from "./config/services.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());

app.get("/health", (req, res) => {
  res.json({ status: "ok", service: "api-gateway" });
});

/**
 * Enrutado hacia los microservicios (slide 04):
 *  /api/users/*      -> User & Activity Service (Node.js)
 *  /api/favorites/*  -> User & Activity Service (Node.js)
 *  /api/score/*      -> Outdoor Analysis Service (Python)
 *  /api/forecast-score, /api/compare, /api/activity/* -> idem
 *
 * El gateway es el único punto de entrada para la SPA (slide 05).
 * TODO: añadir middleware de autenticación (JWT) aquí cuando se implemente
 * el registro/login de usuarios.
 */
app.use(
  "/api/users",
  createProxyMiddleware({
    target: SERVICES.userService,
    changeOrigin: true,
    pathRewrite: { "^/api/users": "/users" },
  })
);

app.use(
  "/api/favorites",
  createProxyMiddleware({
    target: SERVICES.userService,
    changeOrigin: true,
    pathRewrite: { "^/api/favorites": "/favorites" },
  })
);

app.use(
  ["/api/score", "/api/forecast-score", "/api/compare", "/api/activity"],
  createProxyMiddleware({
    target: SERVICES.analysisService,
    changeOrigin: true,
    pathRewrite: (path) => path.replace(/^\/api/, ""),
  })
);

app.use((req, res) => {
  res.status(404).json({ error: "Ruta no encontrada en el Gateway" });
});

app.listen(PORT, () => {
  console.log(`[api-gateway] Escuchando en http://localhost:${PORT}`);
  console.log(`[api-gateway] -> user-service: ${SERVICES.userService}`);
  console.log(`[api-gateway] -> analysis-service: ${SERVICES.analysisService}`);
});
