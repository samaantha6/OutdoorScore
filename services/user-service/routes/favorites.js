import { Router } from "express";
import User from "../models/User.js";

const router = Router();

/**
 * POST /favorites
 * Body: { userId, activity, locationName, latitude, longitude }
 * Añade una ubicación/actividad favorita al usuario (slide 03: "Preferencias
 * y favoritos - guarda ubicaciones/actividades favoritas").
 */
router.post("/", async (req, res) => {
  try {
    const { userId, activity, locationName, latitude, longitude } = req.body;
    if (!userId || !activity || !locationName) {
      return res.status(400).json({ error: "userId, activity y locationName son obligatorios" });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $push: { favorites: { activity, locationName, latitude, longitude } } },
      { new: true, runValidators: true }
    );
    if (!user) return res.status(404).json({ error: "Usuario no encontrado" });

    res.status(201).json(user.favorites);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * GET /favorites?userId=...
 * Lista los favoritos de un usuario.
 */
router.get("/", async (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: "userId es obligatorio" });

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: "Usuario no encontrado" });

    res.json(user.favorites);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * DELETE /favorites/:favoriteId?userId=...
 */
router.delete("/:favoriteId", async (req, res) => {
  try {
    const { userId } = req.query;
    const user = await User.findByIdAndUpdate(
      userId,
      { $pull: { favorites: { _id: req.params.favoriteId } } },
      { new: true }
    );
    if (!user) return res.status(404).json({ error: "Usuario no encontrado" });
    res.json(user.favorites);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
