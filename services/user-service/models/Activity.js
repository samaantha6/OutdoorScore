import mongoose from "mongoose";

/**
 * Catálogo de actividades soportadas (slide 03):
 * senderismo, running, ciclismo, camping, picnic, fotografía, paseo con el perro.
 * scoringWeights se mantiene como referencia informativa; el cálculo real
 * de pesos vive en el Outdoor Analysis Service (Python).
 */
const activitySchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true }, // "senderismo", "running", ...
  name: { type: String, required: true },
  icon: { type: String, default: "🌲" },
  scoringWeights: {
    temperature: Number,
    precipitation: Number,
    wind: Number,
    humidity: Number,
    airQuality: Number,
    uv: Number,
  },
});

export default mongoose.model("Activity", activitySchema);
