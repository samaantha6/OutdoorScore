import mongoose from "mongoose";

/**
 * Modelo de datos según slide 06:
 * User { id, name, email, preferences {frío, lluvia, viento}, favorites[] }
 */
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    preferences: {
      coldTolerance: { type: Number, min: 0, max: 1, default: 0.5 },
      rainTolerance: { type: Number, min: 0, max: 1, default: 0.5 },
      windTolerance: { type: Number, min: 0, max: 1, default: 0.5 },
    },
    favorites: [
      {
        activity: { type: String, required: true },
        locationName: { type: String, required: true },
        latitude: Number,
        longitude: Number,
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
