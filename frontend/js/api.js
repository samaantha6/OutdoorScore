/**
 * Cliente API del frontend. Toda petición pasa por el API Gateway,
 * que la enruta al microservicio correspondiente (Node.js o Python).
 */
const Api = {
  async getScore({ activity, locationName, coldTolerance, rainTolerance, windTolerance }) {
    const params = new URLSearchParams({
      activity,
      location_name: locationName,
      cold_tolerance: coldTolerance,
      rain_tolerance: rainTolerance,
      wind_tolerance: windTolerance,
    });
    const res = await fetch(`${CONFIG.GATEWAY_URL}/api/forecast-score?${params}`);
    if (!res.ok) throw await Api._error(res);
    return res.json();
  },

  async compareDays({ activity, locationName }) {
    const params = new URLSearchParams({ activity, location_name: locationName });
    const res = await fetch(`${CONFIG.GATEWAY_URL}/api/compare?${params}`);
    if (!res.ok) throw await Api._error(res);
    return res.json();
  },

  async addFavorite({ userId, activity, locationName }) {
    const res = await fetch(`${CONFIG.GATEWAY_URL}/api/favorites`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, activity, locationName }),
    });
    if (!res.ok) throw await Api._error(res);
    return res.json();
  },

  async _error(res) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || body.error || detail;
    } catch (_) {}
    return new Error(`(${res.status}) ${detail}`);
  },
};
