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
// Montamos ambos proxies en el mismo prefijo "/api": Express ya recorta ese
// prefijo de req.url antes de pasarlo al middleware, así que lo que llega al
// proxy es ya la ruta "nativa" del microservicio (p.ej. "/forecast-score"),
// sin necesidad de pathRewrite. pathFilter decide a qué peticiones responde
// cada proxy dentro de ese prefijo común.
// pathFilter hace matching por prefijo de string (no hace falta "/**"):
// "/users" ya matchea también "/users/123". No se pueden mezclar strings
// planos con globs en el mismo array (http-proxy-middleware lo rechaza).
app.use(
  "/api",
  createProxyMiddleware({
    target: SERVICES.userService,
    changeOrigin: true,
    pathFilter: ["/users", "/favorites"],
  })
);

app.use(
  "/api",
  createProxyMiddleware({
    target: SERVICES.analysisService,
    changeOrigin: true,
    pathFilter: ["/score", "/forecast-score", "/compare", "/activity"],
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