import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { connectDB } from "./config/db.js";
import usersRouter from "./routes/users.js";
import favoritesRouter from "./routes/favorites.js";
import authRouter from "./routes/auth.js";
import historyRouter from "./routes/history.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4001;

app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({ status: "ok", service: "user-service" });
});

app.get("/", (req, res) => {
  res.json({
    service: "OutdoorScore User & Activity Service",
    health: "/health",
    endpoints: {
      createUser: "POST /users",
      getUser: "GET /users/:id",
      updateUser: "PATCH /users/:id",
      addFavorite: "POST /favorites",
      listFavorites: "GET /favorites?userId=...",
      deleteFavorite: "DELETE /favorites/:favoriteId?userId=...",
    },
  });
});

// Rutas RESTful (slide 04):
// POST /users · GET /users/{id} · POST /favorites · GET /favorites
app.use("/users", usersRouter);
app.use("/auth", authRouter);
app.use("/history", historyRouter);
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
