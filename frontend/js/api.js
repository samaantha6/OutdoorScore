const Api = {
  async request(path, options = {}) {
    const res = await fetch(`${CONFIG.GATEWAY_URL}${path}`, options);
    if (!res.ok) throw await Api._error(res);
    return res.json();
  },
  getScore({ activity, locationName, latitude, longitude, coldTolerance, rainTolerance, windTolerance }) {
    const p = new URLSearchParams({ activity, cold_tolerance: coldTolerance, rain_tolerance: rainTolerance, wind_tolerance: windTolerance });
    if (locationName) p.set("location_name", locationName);
    if (latitude != null) p.set("latitude", latitude); if (longitude != null) p.set("longitude", longitude);
    return Api.request(`/api/forecast-score?${p}`);
  },
  compareDays({ activity, locationName, latitude, longitude, coldTolerance, rainTolerance, windTolerance }) {
    const p = new URLSearchParams({ activity, cold_tolerance: coldTolerance ?? 0.5, rain_tolerance: rainTolerance ?? 0.5, wind_tolerance: windTolerance ?? 0.5 }); if (locationName) p.set("location_name", locationName); if (latitude != null) p.set("latitude", latitude); if (longitude != null) p.set("longitude", longitude);
    return Api.request(`/api/compare?${p}`);
  },
  searchLocations(q) { return Api.request(`/api/geocode?q=${encodeURIComponent(q)}&count=6`); },
  aiInsights(payload) { return Api.request("/api/ai-insights", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }); },
  register(data) { return Api.request("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }); },
  login(data) { return Api.request("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }); },
  google(credential) { return Api.request("/api/auth/google", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({credential})}); },
  updateProfile(token, data) { return Api.request("/api/auth/me", {method:"PATCH", headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify(data)}); },
  favorites(token) {return Api.request("/api/favorites",{headers:{Authorization:`Bearer ${token}`}});},
  addFavorite(token,data){return Api.request("/api/favorites",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify(data)});},
  removeFavorite(token,id){return Api.request(`/api/favorites/${encodeURIComponent(id)}`,{method:"DELETE",headers:{Authorization:`Bearer ${token}`}});},
  me(token) { return Api.request("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } }); },
  saveResult(token, data) { return Api.request("/api/history", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(data) }); },
  history(token) { return Api.request("/api/history", { headers: { Authorization: `Bearer ${token}` } }); },
  async _error(res) { let detail = res.statusText; try { const body = await res.json(); detail = body.detail || body.error || detail; } catch (_) {} return new Error(`(${res.status}) ${detail}`); },
};
