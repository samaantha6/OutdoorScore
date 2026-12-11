import { Router } from "express";
import User from "../models/User.js";

const router = Router();

/**
 * POST /users
 * Crea un nuevo usuario.
 */
router.post("/", async (req, res) => {
  try {
    const { name, email, preferences } = req.body;
    if (!name || !email) {
      return res.status(400).json({ error: "name y email son obligatorios" });
    }
    const user = await User.create({ name, email, preferences });
    res.status(201).json({id:user.id,name:user.name,email:user.email,preferences:user.preferences});
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: "Ya existe un usuario con ese email" });
    }
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /users/:id
 * Devuelve un usuario por su id.
 */
router.get("/:id", async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: "Usuario no encontrado" });
    res.json({id:user.id,name:user.name,email:user.email,preferences:user.preferences});
  } catch (err) {
    res.status(400).json({ error: "id inválido" });
  }
});

/**
 * PATCH /users/:id
 * Actualiza preferencias del usuario (tolerancia frío/lluvia/viento).
 */
router.patch("/:id", async (req, res) => {
  try {
    const { preferences, name } = req.body;
    const update = {};
    if (preferences) update.preferences = preferences;
    if (name) update.name = name;

    const user = await User.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    });
    if (!user) return res.status(404).json({ error: "Usuario no encontrado" });
    res.json({id:user.id,name:user.name,email:user.email,preferences:user.preferences});
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
