import mongoose from "mongoose";

/**
 * Conecta con MongoDB (slide 05: "Persistencia - MongoDB: datos no
 * relacionales (usuarios, favoritos, histórico)").
 */
export async function connectDB() {
  const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/outdoorscore";
  try {
    await mongoose.connect(uri);
    console.log(`[user-service] Conectado a MongoDB: ${uri}`);
  } catch (err) {
    console.error("[user-service] Error conectando a MongoDB:", err.message);
    process.exit(1);
  }
}
