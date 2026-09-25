import mongoose from "mongoose";

const historyItemSchema = new mongoose.Schema({
  activity: { type: String, required: true },
  activityName: String,
  locationName: String,
  latitude: Number,
  longitude: Number,
  score: { type: Number, required: true },
  label: String,
  timestamp: { type: Date, default: Date.now },
  insights: [String],
  createdAt: { type: Date, default: Date.now },
}, { _id: true });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String },
  preferences: {
    coldTolerance: { type: Number, min: 0, max: 1, default: 0.5 },
    rainTolerance: { type: Number, min: 0, max: 1, default: 0.5 },
    windTolerance: { type: Number, min: 0, max: 1, default: 0.5 },
  },
  favorites: [{ activity: { type: String, required: true }, locationName: { type: String, required: true }, latitude: Number, longitude: Number, createdAt: { type: Date, default: Date.now } }],
  history: { type: [historyItemSchema], default: [] },
}, { timestamps: true });

export default mongoose.model("User", userSchema);
