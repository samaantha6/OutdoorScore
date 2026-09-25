/**
 * OutdoorScore SPA — navegación mediante actualización dinámica del DOM,
 * sin recargas de página (slide 07: "Aplicación tipo SPA").
 */
const state = {
  activity: "senderismo",
  location: "Bilbao",
  lastResult: null,
};

const els = {
  activityGrid: document.getElementById("activity-grid"),
  locationInput: document.getElementById("location-input"),
  prefCold: document.getElementById("pref-cold"),
  prefRain: document.getElementById("pref-rain"),
  prefWind: document.getElementById("pref-wind"),
  btnCalcular: document.getElementById("btn-calcular"),
  homeError: document.getElementById("home-error"),

  resultBreadcrumb: document.getElementById("result-breadcrumb"),
  scoreArc: document.getElementById("score-arc"),
  scoreNumber: document.getElementById("score-number"),
  scoreVerdict: document.getElementById("score-verdict"),
  metricRow: document.getElementById("metric-row"),
  top3List: document.getElementById("top3-list"),

  dayBars: document.getElementById("day-bars"),
  bestCallout: document.getElementById("best-callout"),

  statusLine: document.getElementById("status-line"),
};

const CIRCUMFERENCE = 2 * Math.PI * 52; // r=52, ver styles.css

function showScreen(id) {
  document.querySelectorAll("[data-screen]").forEach((s) => (s.hidden = s.id !== id));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setStatus(text) {
  els.statusLine.textContent = text || "";
}

function renderActivityGrid() {
  els.activityGrid.innerHTML = "";
  ACTIVITIES.forEach((a) => {
    const btn = document.createElement("button");
    btn.className = "activity-chip";
    btn.type = "button";
    btn.setAttribute("role", "option");
    btn.setAttribute("aria-selected", String(a.key === state.activity));
    btn.innerHTML = `<span class="activity-chip__icon">${a.icon}</span><span>${a.name}</span>`;
    btn.addEventListener("click", () => {
      state.activity = a.key;
      renderActivityGrid();
    });
    els.activityGrid.appendChild(btn);
  });
}

function verdictClass(label) {
  if (label === "EXCELENTES" || label === "BUENAS") return "score-verdict--good";
  if (label === "REGULARES") return "score-verdict--ok";
  return "score-verdict--bad";
}

function verdictColor(label) {
  if (label === "EXCELENTES" || label === "BUENAS") return "#1B4332";
  if (label === "REGULARES") return "#BC6C25";
  return "#C1483A";
}

function verdictText(label, activityName) {
  const map = {
    EXCELENTES: `🟢 CONDICIONES EXCELENTES para ${activityName.toLowerCase()}`,
    BUENAS: `🟢 CONDICIONES BUENAS para ${activityName.toLowerCase()}`,
    REGULARES: `🟡 CONDICIONES REGULARES para ${activityName.toLowerCase()}`,
    MALAS: `🔴 CONDICIONES DESACONSEJADAS para ${activityName.toLowerCase()}`,
  };
  return map[label] || label;
}

function formatHour(timestamp) {
  const d = new Date(timestamp);
  return d.toLocaleString("es-ES", { weekday: "short", hour: "2-digit", minute: "2-digit" });
}

function renderResult(result) {
  const activityMeta = ACTIVITIES.find((a) => a.key === state.activity);
  els.resultBreadcrumb.textContent = `${state.location} · ${activityMeta.name}`;

  const best = result.best_option;
  els.scoreNumber.textContent = best.score;

  const offset = CIRCUMFERENCE - (best.score / 100) * CIRCUMFERENCE;
  els.scoreArc.style.strokeDashoffset = String(offset);
  els.scoreArc.style.stroke = verdictColor(best.label);

  els.scoreVerdict.textContent = verdictText(best.label, activityMeta.name);
  els.scoreVerdict.className = `score-verdict ${verdictClass(best.label)}`;

  const w = best.weather;
  els.metricRow.innerHTML = `
    <div class="metric"><span class="metric__icon">🌡️</span><span class="metric__value">${Math.round(w.temperature_c)}°C</span><span class="metric__label">Temp.</span></div>
    <div class="metric"><span class="metric__icon">💨</span><span class="metric__value">${Math.round(w.wind_speed_kmh)} km/h</span><span class="metric__label">Viento</span></div>
    <div class="metric"><span class="metric__icon">🌧️</span><span class="metric__value">${Math.round(w.precipitation_probability)}%</span><span class="metric__label">Lluvia</span></div>
    <div class="metric"><span class="metric__icon">☀️</span><span class="metric__value">UV ${Math.round(w.uv_index)}</span><span class="metric__label">Índice UV</span></div>
  `;

  els.top3List.innerHTML = result.top_3
    .map(
      (opt, i) => `
      <li>
        <span><span class="rank">${i + 1}º</span>${formatHour(opt.timestamp)}</span>
        <span class="top3-score">${opt.score}/100</span>
      </li>`
    )
    .join("");
}

function renderCompare(compareResult) {
  const scores = compareResult.days.map((d) => d.best_score);
  const max = Math.max(...scores, 1);

  els.dayBars.innerHTML = compareResult.days
    .map((d) => {
      const heightPct = Math.max(8, (d.best_score / max) * 100);
      const dayLabel = new Date(d.date).toLocaleDateString("es-ES", { weekday: "short" }).toUpperCase();
      const color =
        d.label === "EXCELENTES" || d.label === "BUENAS" ? "#52796F" : d.label === "REGULARES" ? "#E9A23B" : "#C1483A";
      return `
        <div class="day-bar">
          <span class="day-bar__score">${d.best_score}</span>
          <div class="day-bar__fill" style="height:${heightPct}%; background:${color}"></div>
          <span class="day-bar__label">${dayLabel}</span>
        </div>`;
    })
    .join("");

  const best = compareResult.days.reduce((a, b) => (b.best_score > a.best_score ? b : a));
  els.bestCallout.innerHTML = `Mejor momento para salir:<br/><strong>${formatHour(best.best_hour)} → ${best.best_score}/100</strong>`;
}

async function handleCalcular() {
  state.location = els.locationInput.value.trim() || "Bilbao";
  els.homeError.hidden = true;
  els.btnCalcular.disabled = true;
  els.btnCalcular.textContent = "CALCULANDO…";
  setStatus("Consultando datos meteorológicos y de calidad del aire…");

  try {
    const result = await Api.getScore({
      activity: state.activity,
      locationName: state.location,
      coldTolerance: els.prefCold.value,
      rainTolerance: els.prefRain.value,
      windTolerance: els.prefWind.value,
    });
    state.lastResult = result;
    renderResult(result);
    showScreen("screen-result");
    setStatus("");
  } catch (err) {
    els.homeError.textContent = `No se pudo calcular el OutdoorScore: ${err.message}`;
    els.homeError.hidden = false;
    setStatus("");
  } finally {
    els.btnCalcular.disabled = false;
    els.btnCalcular.textContent = "CALCULAR";
  }
}

async function handleVerComparativa() {
  setStatus("Comparando los próximos días…");
  try {
    const compareResult = await Api.compareDays({ activity: state.activity, locationName: state.location });
    renderCompare(compareResult);
    showScreen("screen-compare");
    setStatus("");
  } catch (err) {
    setStatus(`Error al comparar días: ${err.message}`);
  }
}

// ---------- eventos ----------
renderActivityGrid();
els.btnCalcular.addEventListener("click", handleCalcular);
document.getElementById("btn-back-home").addEventListener("click", () => showScreen("screen-home"));
document.getElementById("btn-back-result").addEventListener("click", () => showScreen("screen-result"));
document.getElementById("btn-ver-comparativa").addEventListener("click", handleVerComparativa);
document.getElementById("btn-fav").addEventListener("click", () => {
  setStatus("Guardar en favoritos requiere iniciar sesión (pendiente de implementar).");
});
