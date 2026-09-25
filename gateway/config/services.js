/**
 * URLs de los microservicios destino (slide 04).
 * En docker-compose se resuelven por nombre de servicio;
 * en local, por localhost + puerto.
 */
export const SERVICES = {
  userService: process.env.USER_SERVICE_URL || "http://localhost:4001",
  analysisService: process.env.ANALYSIS_SERVICE_URL || "http://localhost:8001",
};
