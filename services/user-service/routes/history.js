import { Router } from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET;

function userIdFrom(req) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token || !JWT_SECRET) throw new Error("Authentication required");
  return jwt.verify(token, JWT_SECRET).sub;
}

router.get("/", async (req, res) => {
  try {
    const user = await User.findById(userIdFrom(req)).select("history");
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(user.history || []);
  } catch (_) { res.status(401).json({ error: "Authentication required" }); }
});

router.post("/", async (req, res) => {
  try {
    const user = await User.findById(userIdFrom(req));
    if (!user) return res.status(404).json({ error: "User not found" });
    const { activity, activityName, locationName, latitude, longitude, score, label, timestamp, insights, comparison } = req.body;
    if (!activity || score === undefined) return res.status(400).json({ error: "activity and score are required" });
    if (!timestamp || !Number.isFinite(Date.parse(timestamp))) return res.status(400).json({error:"Valid forecast timestamp required"});
    user.history.unshift({ activity, activityName, locationName, latitude, longitude, score, label, timestamp, insights, comparison: Array.isArray(comparison) ? comparison.slice(0, 14) : [] });
    user.history = user.history.slice(0, 50);
    await user.save();
    res.status(201).json(user.history[0]);
  } catch (err) { res.status(401).json({ error: err.message }); }
});

export default router;
