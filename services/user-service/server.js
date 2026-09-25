import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { connectDB } from "./config/db.js";
import usersRouter from "./routes/users.js";
import favoritesRouter from "./routes/favorites.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4001;

app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({ status: "ok", service: "user-service" });
});

// Rutas RESTful (slide 04):
// POST /users · GET /users/{id} · POST /favorites · GET /favorites
app.use("/users", usersRouter);
app.use("/favorites", favoritesRouter);

app.use((req, res) => {
  res.status(404).json({ error: "Ruta no encontrada" });
});

async function start() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`[user-service] Escuchando en http://localhost:${PORT}`);
  });
}

start();
