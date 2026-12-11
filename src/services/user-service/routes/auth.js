import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { OAuth2Client } from "google-auth-library";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET;
const googleClient = new OAuth2Client();

function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email, preferences: user.preferences, favorites: user.favorites };
}

router.post("/register", async (req, res) => {
  try {
    if (!JWT_SECRET) return res.status(503).json({error:"JWT_SECRET is not configured"});
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: "Name, email and password are required" });
    if (password.length < 6) return res.status(400).json({ error: "Password must contain at least 6 characters" });
    const exists = await User.findOne({ email: email.toLowerCase().trim() });
    if (exists) return res.status(409).json({ error: "An account with this email already exists" });
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email: email.toLowerCase().trim(), passwordHash });
    const token = jwt.sign({ sub: user._id.toString(), email: user.email }, JWT_SECRET, { expiresIn: "7d" });
    res.status(201).json({ token, user: publicUser(user) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post("/login", async (req, res) => {
  try {
    if (!JWT_SECRET) return res.status(503).json({error:"JWT_SECRET is not configured"});
    const { email, password } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase().trim() });
    if (!user || !user.passwordHash || !(await bcrypt.compare(password || "", user.passwordHash))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const token = jwt.sign({ sub: user._id.toString(), email: user.email }, JWT_SECRET, { expiresIn: "7d" });
    res.json({ token, user: publicUser(user) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get("/me", async (req, res) => {
  try {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    if (!token) return res.status(401).json({ error: "Authentication required" });
    if (!JWT_SECRET) return res.status(503).json({error:"JWT_SECRET is not configured"});
    const payload = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(publicUser(user));
  } catch (_) { res.status(401).json({ error: "Invalid or expired token" }); }
});

router.patch("/me", async (req, res) => {
  try {
    if (!JWT_SECRET) return res.status(503).json({error:"JWT is not configured"});
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    const payload = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(404).json({error:"User not found"});
    if (typeof req.body.name === "string") {
      const name = req.body.name.trim();
      if (!name || name.length > 80) return res.status(400).json({error:"Invalid name"});
      user.name = name;
    }
    if (req.body.preferences) {
      for (const k of ["coldTolerance", "rainTolerance", "windTolerance"]) {
        if (req.body.preferences[k] !== undefined) {
          const n = Number(req.body.preferences[k]);
          if (!Number.isFinite(n) || n < 0 || n > 1) return res.status(400).json({error:"Invalid tolerance"});
          user.preferences[k] = n;
        }
      }
    }
    await user.save();
    res.json(publicUser(user));
  } catch (_) { res.status(401).json({error:"Invalid or expired session"}); }
});

router.post("/google", async (req, res) => {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId || !JWT_SECRET) return res.status(503).json({ error: "Google sign-in is not configured" });
    if (typeof req.body?.credential !== "string") return res.status(400).json({ error: "Missing Google credential" });
    const ticket = await googleClient.verifyIdToken({ idToken: req.body.credential, audience: clientId });
    const profile = ticket.getPayload();
    if (!profile?.email_verified || !profile?.email || !profile?.sub) return res.status(401).json({ error: "Unverified Google account" });
    const email = profile.email.toLowerCase().trim();
    let user = await User.findOne({ googleId: profile.sub });
    if (!user) {
      user = await User.findOne({ email });
      // Link an existing account only when Google asserts a verified address.
      if (user) { user.googleId = profile.sub; await user.save(); }
      else user = await User.create({ name: profile.name || email.split("@")[0], email, googleId: profile.sub });
    }
    const token = jwt.sign({ sub: String(user._id), email: user.email }, JWT_SECRET, { expiresIn: "7d" });
    res.json({ token, user: publicUser(user) });
  } catch (_) { res.status(401).json({ error: "Google authentication failed" }); }
});

export default router;
