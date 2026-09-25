// Punto único de entrada: la SPA solo habla con el API Gateway (slide 05),
// nunca directamente con los microservicios.
const CONFIG = {
  GATEWAY_URL: "http://localhost:3000",
};

const ACTIVITIES = [
  { key: "senderismo", name: "Senderismo", icon: "🚶" },
  { key: "running", name: "Running", icon: "🏃" },
  { key: "ciclismo", name: "Ciclismo", icon: "🚴" },
  { key: "picnic", name: "Picnic", icon: "🧺" },
  { key: "camping", name: "Camping", icon: "🏕️" },
  { key: "fotografia", name: "Fotografía", icon: "📷" },
  { key: "paseo_perro", name: "Paseo con el perro", icon: "🐕" },
];
