import { Router } from "express";
import User from "../models/User.js";
import jwt from "jsonwebtoken";
function currentId(req) { const raw=req.headers.authorization?.replace(/^Bearer\s+/i, ""); if(!raw || !process.env.JWT_SECRET) throw new Error("Unauthenticated"); return jwt.verify(raw,process.env.JWT_SECRET).sub; }

const router = Router();

/**
 * POST /favorites
 * Body: { userId, activity, locationName, latitude, longitude }
 * Añade una ubicación/actividad favorita al usuario (slide 03: "Preferencias
 * y favoritos - guarda ubicaciones/actividades favoritas").
 */
router.post("/", async (req, res) => {
  try {
    const { activity, activityName, locationName, latitude, longitude, score, label, timestamp, comparison } = req.body;
    const userId = currentId(req);
    if (!activity || !locationName) {
      return res.status(400).json({ error: "activity and locationName are required" });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $push: { favorites: { activity, activityName, locationName, latitude, longitude, score, label, timestamp, comparison: Array.isArray(comparison) ? comparison.slice(0,14) : [] } } },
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
    const userId = currentId(req);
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
    const userId = currentId(req);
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
