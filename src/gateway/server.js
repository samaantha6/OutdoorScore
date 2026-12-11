import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createProxyMiddleware } from "http-proxy-middleware";
import { readFileSync } from "node:fs";
import swaggerUi from "swagger-ui-express";
import YAML from "yaml";
import { SERVICES } from "./config/services.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());

app.get("/health", (req, res) => {
  res.json({ status: "ok", service: "api-gateway" });
});

// Documentación OpenAPI 3.0 de toda la API (gateway + microservicios)
const openapiSpec = YAML.parse(
  readFileSync(new URL("./openapi.yaml", import.meta.url), "utf8")
);
app.get("/openapi.json", (req, res) => res.json(openapiSpec));
app.use("/docs", swaggerUi.serve, swaggerUi.setup(openapiSpec, { customSiteTitle: "OutdoorScore API" }));

app.get("/", (req, res) => {
  res.json({
    service: "OutdoorScore API Gateway",
    health: "/health",
    openapi: "/openapi.json",
    swaggerUi: "/docs",
    endpoints: {
      favorites: "/api/favorites",
      auth: "POST /api/auth/register · POST /api/auth/login · GET /api/auth/me",
      history: "GET|POST /api/history",
      geocode: "GET /api/geocode?q=...",
      aiInsights: "POST /api/ai-insights",
      score: "POST /api/score",
      forecastScore: "GET /api/forecast-score?activity=...&location_name=...",
      compare: "GET /api/compare?activity=...&location_name=...",
      activityRecommendations: "GET /api/activity/{type}/recommendations",
    },
    analysisServiceDocs: `${SERVICES.analysisService}/docs`,
  });
});


app.use(
  "/api",
  createProxyMiddleware({
    target: SERVICES.userService,
    changeOrigin: true,
    pathFilter: ["/favorites", "/auth", "/history"],
  })
);

app.use(
  "/api",
  createProxyMiddleware({
    target: SERVICES.analysisService,
    changeOrigin: true,
    pathFilter: ["/score", "/forecast-score", "/compare", "/activity", "/geocode", "/ai-insights"],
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