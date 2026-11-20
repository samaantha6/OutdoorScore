const state = {
  language: localStorage.getItem("os-language") || "en",
  activity: "senderismo", locationName: "Bilbao, Spain", latitude: 43.2630, longitude: -2.9350,
  lastResult: null, lastComparison: null, resultContext: null, savedFavoriteId: null, map: null, marker: null, authMode: "login", token: localStorage.getItem("os-token"), user: null,
};

const els = Object.fromEntries(["activity-grid","location-search","location-suggestions","selected-location-name","selected-location-coords","pref-cold","pref-rain","pref-wind","btn-calcular","home-error","result-breadcrumb","result-activity-title","result-location-title","score-arc","score-number","score-verdict","score-summary-text","metric-row","top3-list","ai-insights","day-bars","best-callout","status-line","auth-modal","auth-title","auth-subtitle","auth-form","auth-name","auth-email","auth-password","auth-submit","auth-error","tab-login","tab-register","history-list"].map(id=>[id,document.getElementById(id)]));
const CIRCUMFERENCE = 2 * Math.PI * 52;

const T = {
  en: { eyebrow:"OUTDOOR PLANNING", heroTitle:"Find your best moment outdoors.", heroSub:"Choose an activity, pick a place and get a weather-based score with useful recommendations.", activityTitle:"Choose an activity", locationTitle:"Pick a location", locationHint:"Search or click the map", calculate:"CALCULATE OUTDOORSCORE", preferences:"Adjust my preferences", cold:"Cold tolerance", rain:"Rain tolerance", wind:"Wind tolerance", yourResult:"YOUR RESULT", bestMoments:"Best moments", nextHours:"next hours", planAhead:"Plan ahead", compareHint:"Compare the next days and find the strongest window.", compareDays:"Compare days", saveTitle:"Keep this result", saveHint:"Create a free account to save this calculation and access it later.", saveResult:"Save result", notNow:"Not now", aiInsights:"AI insights", newCalculation:"New calculation", backResult:"Result", backHome:"Home", compareEyebrow:"FORECAST COMPARISON", compareTitle:"Which day looks best?", compareSub:"A quick view of the strongest score available each day.", historyEyebrow:"YOUR RECENT SEARCHES", favorites:"Favorites", favoritesEyebrow:"SAVED RESULTS", settings:"Settings", logout:"Log out", displayName:"Display name", saveSettings:"Save settings", historyTitle:"History", signIn:"Sign in", register:"Create account", saveYourResult:"Save your result", saveSubtitle:"Sign in or create a free account to keep your calculation." },
  es: { eyebrow:"PLANIFICACIÓN AL AIRE LIBRE", heroTitle:"Encuentra tu mejor momento al aire libre.", heroSub:"Elige una actividad, selecciona un lugar y obtén una puntuación meteorológica con recomendaciones útiles.", activityTitle:"Elige una actividad", locationTitle:"Elige una ubicación", locationHint:"Busca o pulsa en el mapa", calculate:"CALCULAR OUTDOORSCORE", preferences:"Ajustar mis preferencias", cold:"Tolerancia al frío", rain:"Tolerancia a la lluvia", wind:"Tolerancia al viento", yourResult:"TU RESULTADO", bestMoments:"Mejores momentos", nextHours:"próximas horas", planAhead:"Planifica", compareHint:"Compara los próximos días y encuentra la franja más favorable.", compareDays:"Comparar días", saveTitle:"Guarda este resultado", saveHint:"Crea una cuenta gratuita para guardar este cálculo y consultarlo después.", saveResult:"Guardar resultado", notNow:"Ahora no", aiInsights:"Consejos con IA", newCalculation:"Nuevo cálculo", backResult:"Resultado", backHome:"Inicio", compareEyebrow:"COMPARATIVA DE PREVISIÓN", compareTitle:"¿Qué día parece mejor?", compareSub:"Vista rápida de la mejor puntuación disponible cada día.", historyEyebrow:"TUS BÚSQUEDAS RECIENTES", favorites:"Favoritos", favoritesEyebrow:"RESULTADOS GUARDADOS", settings:"Ajustes", logout:"Cerrar sesión", displayName:"Nombre visible", saveSettings:"Guardar ajustes", historyTitle:"Historial", signIn:"Iniciar sesión", register:"Crear cuenta", saveYourResult:"Guarda tu resultado", saveSubtitle:"Inicia sesión o crea una cuenta gratuita para conservar tu cálculo." }
};
function t(key){return T[state.language][key] || key;}
function activityMeta(){return ACTIVITIES.find(a=>a.key===state.activity);}
function activityName(){return activityMeta().name[state.language];}
// Display values are localized at render time; MongoDB keeps stable activity IDs.
function localizedActivity(key, fallback=''){
  const normalized=String(key??'').trim().toLocaleLowerCase();
  const match=ACTIVITIES.find(a=>a.key.toLocaleLowerCase()===normalized || Object.values(a.name).some(n=>n.toLocaleLowerCase()===normalized));
  if(match)return match.name[state.language];
  return fallback || (key ? String(key).charAt(0).toLocaleUpperCase()+String(key).slice(1) : '—');
}
const CONDITION_LABELS={
  EXCELENTES:{en:'Excellent',es:'Excelentes'},
  BUENAS:{en:'Good',es:'Buenas'},
  REGULARES:{en:'Fair',es:'Regulares'},
  MALAS:{en:'Poor',es:'Malas'}
};
function localizedCondition(label){
  const key=String(label??'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
  return CONDITION_LABELS[key]?.[state.language] || String(label??'');
}

function showScreen(id){document.querySelectorAll("[data-screen]").forEach(s=>s.hidden=s.id!==id); window.scrollTo({top:0,behavior:"smooth"});}
function setStatus(x){els["status-line"].textContent=x||"";}
function escapeHtml(v){return String(v??"").replace(/[&<>'"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]));}
function verdictClass(label){return label==="EXCELENTES"||label==="BUENAS"?"score-verdict--good":label==="REGULARES"?"score-verdict--ok":"score-verdict--bad";}
function verdictColor(label){return label==="EXCELENTES"||label==="BUENAS"?"#1B4332":label==="REGULARES"?"#BC6C25":"#C1483A";}
function verdictText(label){const en={EXCELENTES:`Excellent conditions for ${activityName().toLowerCase()}`,BUENAS:`Good conditions for ${activityName().toLowerCase()}`,REGULARES:`Fair conditions for ${activityName().toLowerCase()}`,MALAS:`Poor conditions for ${activityName().toLowerCase()}`}; const es={EXCELENTES:`Condiciones excelentes para ${activityName().toLowerCase()}`,BUENAS:`Buenas condiciones para ${activityName().toLowerCase()}`,REGULARES:`Condiciones regulares para ${activityName().toLowerCase()}`,MALAS:`Condiciones poco recomendables para ${activityName().toLowerCase()}`}; return (state.language==="es"?es:en)[label]||label;}
function formatHour(ts){return new Date(ts).toLocaleString(state.language==="es"?"es-ES":"en-GB",{weekday:"short",hour:"2-digit",minute:"2-digit"});}

function applyTranslations(){document.querySelectorAll("[data-i18n]").forEach(el=>el.textContent=t(el.dataset.i18n)); document.documentElement.lang=state.language; document.getElementById("btn-language").textContent=state.language==="en"?"ES":"EN"; document.getElementById("btn-auth").textContent=state.user?`${state.user.name} ▾`:t("signIn"); els["location-search"].placeholder=state.language==="es"?"Busca una ciudad o lugar...":"Search a city or place..."; els["auth-name"].closest("label").style.display=state.authMode==="register"?"block":"none"; els["auth-title"].textContent=t("saveYourResult"); els["auth-subtitle"].textContent=t("saveSubtitle"); els["auth-submit"].textContent=state.authMode==="register"?t("register"):t("signIn"); els["tab-login"].textContent=t("signIn"); els["tab-register"].textContent=t("register"); renderActivityGrid();}
function renderActivityGrid(){els["activity-grid"].innerHTML=ACTIVITIES.map(a=>`<button class="activity-chip" type="button" role="option" aria-selected="${a.key===state.activity}"><span class="activity-chip__icon">${a.icon}</span><span>${a.name[state.language]}</span></button>`).join(""); els["activity-grid"].querySelectorAll("button").forEach((b,i)=>b.onclick=()=>{state.activity=ACTIVITIES[i].key;renderActivityGrid();});}

function initMap(){
  state.map=L.map("map",{zoomControl:false}).setView([state.latitude,state.longitude],11);
  L.control.zoom({position:"bottomright"}).addTo(state.map);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(state.map);
  state.marker=L.marker([state.latitude,state.longitude],{draggable:true}).addTo(state.map);
  state.marker.on("dragend",()=>{const p=state.marker.getLatLng(); selectLocation({latitude:p.lat,longitude:p.lng,name:state.language==="es"?"Ubicación seleccionada":"Selected location"},false);});
  state.map.on("click",e=>selectLocation({latitude:e.latlng.lat,longitude:e.latlng.lng,name:state.language==="es"?"Ubicación seleccionada":"Selected location"},false));
}
function selectLocation(place,fly=true){state.locationName=place.name||"Selected location";state.latitude=Number(place.latitude);state.longitude=Number(place.longitude);els["selected-location-name"].textContent=state.locationName+(place.country?`, ${place.country}`:"");els["selected-location-coords"].textContent=`${state.latitude.toFixed(4)}, ${state.longitude.toFixed(4)}`; if(state.marker)state.marker.setLatLng([state.latitude,state.longitude]); if(fly&&state.map)state.map.setView([state.latitude,state.longitude],13,{animate:true}); els["location-suggestions"].innerHTML="";}
let searchTimer;
els["location-search"].addEventListener("input",()=>{clearTimeout(searchTimer);const q=els["location-search"].value.trim();if(q.length<2){els["location-suggestions"].innerHTML="";return;}searchTimer=setTimeout(async()=>{try{const data=await Api.searchLocations(q);els["location-suggestions"].innerHTML=data.results.map((r,i)=>`<button type="button" data-index="${i}"><strong>${escapeHtml(r.name)}</strong><span>${escapeHtml([r.admin1,r.country].filter(Boolean).join(", "))}</span></button>`).join("");els["location-suggestions"].querySelectorAll("button").forEach((b,i)=>b.onclick=()=>selectLocation(data.results[i]));}catch(e){setStatus(e.message);}},300);});

async function handleCalculate(){els["home-error"].hidden=true;els["btn-calcular"].disabled=true;setStatus(state.language==="es"?"Consultando previsión…":"Checking forecast…");try{const r=await Api.getScore({activity:state.activity,locationName:state.locationName,latitude:state.latitude,longitude:state.longitude,coldTolerance:els["pref-cold"].value,rainTolerance:els["pref-rain"].value,windTolerance:els["pref-wind"].value});state.lastResult=r;state.lastComparison=null;state.resultContext={activity:state.activity,activityName:activityName(),locationName:state.locationName,latitude:state.latitude,longitude:state.longitude};state.savedFavoriteId=null;updateFavoriteStar();renderResult(r);showScreen("screen-result");setStatus("");loadAI(r);if(state.token){recordHistory(r).catch(console.warn);syncFavoriteStar().catch(console.warn);}}catch(e){els["home-error"].textContent=e.message;els["home-error"].hidden=false;setStatus("");}finally{els["btn-calcular"].disabled=false;}}
function renderResult(r){const best=r.best_option;els["result-activity-title"].textContent=activityName();els["result-location-title"].textContent=state.locationName;els["result-breadcrumb"].textContent=`${state.locationName} · ${activityName()}`;els["score-number"].textContent=best.score;els["score-arc"].style.strokeDashoffset=String(CIRCUMFERENCE-(best.score/100)*CIRCUMFERENCE);els["score-arc"].style.stroke=verdictColor(best.label);els["score-verdict"].textContent=verdictText(best.label);els["score-verdict"].className=`score-verdict ${verdictClass(best.label)}`;els["score-summary-text"].textContent=state.language==="es"?`Mejor franja: ${formatHour(best.timestamp)}. El índice combina temperatura, lluvia, viento, humedad, calidad del aire y UV.`:`Best window: ${formatHour(best.timestamp)}. The score combines temperature, rain, wind, humidity, air quality and UV.`;const w=best.weather;els["metric-row"].innerHTML=[['🌡️',`${Math.round(w.temperature_c)}°C`,state.language==='es'?'Temperatura':'Temperature'],['💨',`${Math.round(w.wind_speed_kmh)} km/h`,state.language==='es'?'Viento':'Wind'],['🌧️',`${Math.round(w.precipitation_probability)}%`,state.language==='es'?'Lluvia':'Rain'],['☀️',`UV ${Math.round(w.uv_index)}`,state.language==='es'?'Índice UV':'UV index'],['💧',`${Math.round(w.humidity_percent)}%`,state.language==='es'?'Humedad':'Humidity'],['🌫️',w.air_quality_index==null?'—':Math.round(w.air_quality_index),state.language==='es'?'Aire':'Air quality']].map(x=>`<div class="metric"><span class="metric__icon">${x[0]}</span><span class="metric__value">${x[1]}</span><span class="metric__label">${x[2]}</span></div>`).join('');els["top3-list"].innerHTML=r.top_3.map((o,i)=>`<li><span><span class="rank">${i+1}</span>${formatHour(o.timestamp)}</span><span class="top3-score">${o.score}/100</span></li>`).join('');}
async function loadAI(r) {
  const container = els["ai-insights"];

  container.innerHTML = `
    <div class="ai-loading">
      <div class="skeleton-line"></div>
      <div class="skeleton-line"></div>
      <div class="skeleton-line short"></div>
    </div>
  `;

  try {
    const x = await Api.aiInsights({
      language: state.language,
      activity: state.activity,
      score: r.best_option.score,
      weather: r.best_option.weather,
      breakdown: r.best_option.breakdown,
    });

    const isGemini = x.provider === "gemini";

    const title = state.language === "es"
      ? (isGemini ? "Consejos con IA" : "Consejos de OutdoorScore")
      : (isGemini ? "AI-powered insights" : "OutdoorScore insights");

    const source = isGemini
      ? (state.language === "es"
          ? "Generado por Gemini"
          : "Powered by Gemini")
      : (state.language === "es"
          ? "Basado en el análisis meteorológico de OutdoorScore"
          : "Based on OutdoorScore weather analysis");

    const icon = isGemini ? "✦" : "ⓘ";

    container.innerHTML = `
      <div class="ai-header">
        <div class="ai-header__title">
          <span class="ai-header__icon">${icon}</span>
          <strong>${title}</strong>
        </div>

        <span class="ai-header__source">
          ${source}
        </span>
      </div>

      <div class="ai-insights-list">
        ${x.insights.slice(0, 3).map((v, i) => `
          <div class="insight">
            <span>${i + 1}</span>
            <p>${escapeHtml(v)}</p>
          </div>
        `).join("")}
      </div>
    `;
  } catch (e) {
    container.innerHTML = `
      <div class="ai-header">
        <div class="ai-header__title">
          <span class="ai-header__icon">ⓘ</span>
          <strong>
            ${state.language === "es"
              ? "Consejos con IA"
              : "AI insights"}
          </strong>
        </div>

        <span class="ai-header__source">
          ${state.language === "es"
            ? "Temporalmente no disponible"
            : "Temporarily unavailable"}
        </span>
      </div>

      <p class="muted">
        ${state.language === "es"
          ? "No se han podido generar los consejos."
          : "The insights could not be generated."}
      </p>
    `;
  }
}
async function fetchComparison(){
  const r=await Api.compareDays({activity:state.activity,locationName:state.locationName,latitude:state.latitude,longitude:state.longitude,coldTolerance:els["pref-cold"].value,rainTolerance:els["pref-rain"].value,windTolerance:els["pref-wind"].value});
  state.lastComparison=r.days||[]; return r;
}
function renderComparison(days){
    if(!days?.length)return;
    const r={days};
    const max=Math.max(...r.days.map(d=>d.best_score),1);
    els['day-bars'].innerHTML=r.days.map(d=>`<div class="day-bar"><span class="day-bar__score">${d.best_score}</span><div class="day-bar__fill" style="height:${Math.max(10,d.best_score/max*100)}%"></div><span class="day-bar__label">${new Date(d.date+'T12:00:00').toLocaleDateString(state.language==='es'?'es-ES':'en-GB',{weekday:'short'}).toUpperCase()}</span></div>`).join('');
    const best=r.days.reduce((a,b)=>b.best_score>a.best_score?b:a);
    els['best-callout'].innerHTML=`${state.language==='es'?'Mejor franja disponible':'Strongest available window'}<br><strong>${formatHour(best.best_hour)} → ${best.best_score}/100</strong>`;
    document.getElementById('compare-detail-heading').textContent=state.language==='es'?'Análisis por día':'Day-by-day breakdown';
    document.getElementById('compare-details').innerHTML=r.days.map(d=>{
      const w=d.weather||{};
      const date=new Date(d.date+'T12:00:00').toLocaleDateString(state.language==='es'?'es-ES':'en-GB',{weekday:'long',day:'numeric',month:'short'});
      const item=(icon,value,label)=>`<div class="compare-metric"><span>${icon} ${escapeHtml(value)}</span><small>${label}</small></div>`;
      return `<article class="compare-day"><div class="compare-day__head"><div><strong>${escapeHtml(date)}</strong><small>${escapeHtml(localizedCondition(d.label))}</small></div><b>${d.best_score}/100</b></div><p>${state.language==='es'?'Mejor hora':'Best hour'}: <strong>${formatHour(d.best_hour)}</strong> · ${state.language==='es'?'Media':'Average'}: <strong>${d.average_score??'—'}/100</strong> · ${state.language==='es'?'Mínima':'Lowest'}: <strong>${d.worst_score??'—'}/100</strong></p><div class="compare-metrics">${item('🌡️',w.temperature_c==null?'—':`${Math.round(w.temperature_c)}°C`,state.language==='es'?'Temperatura':'Temperature')}${item('🌧️',w.precipitation_probability==null?'—':`${Math.round(w.precipitation_probability)}%`,state.language==='es'?'Lluvia':'Rain')}${item('💨',w.wind_speed_kmh==null?'—':`${Math.round(w.wind_speed_kmh)} km/h`,state.language==='es'?'Viento':'Wind')}${item('☀️',w.uv_index==null?'—':`UV ${Math.round(w.uv_index)}`,'UV')}</div></article>`;
    }).join('');
    showScreen('screen-compare'); setStatus('');
}
async function handleCompare(){
  setStatus(state.language==='es'?'Comparando días…':'Comparing days…');
  try{const r=await fetchComparison();if(!r.days?.length)throw new Error('No forecast data available');renderComparison(r.days);}
  catch(e){setStatus(e.message);}
}

function openAuth(){els["auth-modal"].hidden=false;els["auth-error"].hidden=true;applyTranslations();}
function closeAuth(){els["auth-modal"].hidden=true;}
function setAuthMode(mode){state.authMode=mode;els["tab-login"].classList.toggle('active',mode==='login');els["tab-register"].classList.toggle('active',mode==='register');applyTranslations();}
async function submitAuth(e){e.preventDefault();els["auth-error"].hidden=true;try{const data=state.authMode==='register'?await Api.register({name:els["auth-name"].value,email:els["auth-email"].value,password:els["auth-password"].value}):await Api.login({email:els["auth-email"].value,password:els["auth-password"].value});setSession(data);}catch(err){els["auth-error"].textContent=err.message;els["auth-error"].hidden=false;}}
async function recordHistory(result){
  if(!state.token || !result?.best_option)return;
  const b=result.best_option;
  await Api.saveResult(state.token,{activity:state.activity,activityName:activityName(),locationName:state.locationName,latitude:state.latitude,longitude:state.longitude,score:b.score,label:b.label,timestamp:b.timestamp,comparison:[]});
}
async function saveCurrentResult(){
  await favoriteCurrent();
}
async function openHistory(){
  if(!state.token){openAuth();return;}
  accountMenu(false);
  try{
    const items=await Api.history(state.token);
    els['history-list'].innerHTML=items.length?items.map(x=>`<article class="history-item"><div><strong>${escapeHtml(localizedActivity(x.activity,x.activityName))}</strong><span>${escapeHtml(x.locationName||'')}</span><small>${state.language==='es'?'Consultado':'Searched'}: ${new Date(x.createdAt||x.timestamp).toLocaleString(state.language==='es'?'es-ES':'en-GB',{dateStyle:'medium',timeStyle:'short'})}</small></div></article>`).join(''):`<p class="muted">${state.language==='es'?'Todavía no has realizado búsquedas con tu cuenta.':'You have not made any searches with your account yet.'}</p>`;
    showScreen('screen-history');
  }catch(e){setStatus(e.message);}
}

function accountMenu(open){document.getElementById('account-menu').hidden=!open;document.getElementById('btn-auth').setAttribute('aria-expanded',String(open));}
function setSession(data){state.savedFavoriteId=null;updateFavoriteStar();state.token=data.token;state.user=data.user;localStorage.setItem('os-token',state.token);closeAuth();accountMenu(false);applyTranslations();syncPreferences();syncFavoriteStar().catch(console.warn);}
function syncPreferences(){if(!state.user?.preferences)return;for(const [key,id] of [['coldTolerance','pref-cold'],['rainTolerance','pref-rain'],['windTolerance','pref-wind']]){const n=state.user.preferences[key];if(n!=null)document.getElementById(id).value=n;}}
function favoriteComparisonMarkup(days){
  if(!Array.isArray(days)||!days.length)return '';
  return `<details class="history-compare"><summary>${state.language==='es'?'Ver comparativa guardada':'View saved comparison'} (${days.length})</summary><div>${days.map(d=>`<p>${escapeHtml(d.date||'')} · ${Number(d.best_score??0)}/100 · ${formatHour(d.best_hour)}</p>`).join('')}</div></details>`;
}
async function openFavorites(){
  if(!state.token){openAuth();return;}
  accountMenu(false);
  try{
    const list=await Api.favorites(state.token);
    document.getElementById('favorites-list').innerHTML=list.length?list.map(x=>`<article class="history-item"><div><strong>${escapeHtml(localizedActivity(x.activity,x.activityName))}</strong><span>${escapeHtml(x.locationName||'')}</span>${x.timestamp?`<small>${state.language==='es'?'Fecha prevista':'Forecast date'}: ${new Date(x.timestamp).toLocaleDateString(state.language==='es'?'es-ES':'en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'})} · ${formatHour(x.timestamp)}</small>`:''}${x.label?`<small>${escapeHtml(localizedCondition(x.label))}</small>`:''}${favoriteComparisonMarkup(x.comparison)}</div><div class="favorite-actions">${Number.isFinite(x.score)?`<b>${x.score}/100</b>`:''}<button type="button" class="btn-ghost remove-favorite" data-id="${escapeHtml(x._id)}">${state.language==='es'?'Eliminar':'Remove'}</button></div></article>`).join(''):`<p class="muted">${state.language==='es'?'Todavía no tienes resultados favoritos.':'You have no favorite results yet.'}</p>`;
    document.querySelectorAll('.remove-favorite').forEach(b=>b.onclick=async()=>{try{await Api.removeFavorite(state.token,b.dataset.id);if(state.savedFavoriteId===b.dataset.id){state.savedFavoriteId=null;updateFavoriteStar();}openFavorites();}catch(e){setStatus(e.message);}});
    showScreen('screen-favorites');
  }catch(e){setStatus(e.message);}
}
function updateFavoriteStar(){
  const button=document.getElementById('btn-result-save');
  const saved=Boolean(state.savedFavoriteId);
  button.textContent=saved?'★':'☆';
  button.style.color=saved?'#D89B00':'';
  button.style.backgroundColor=saved?'#FFF7DC':'';
  button.classList.toggle('is-favorite',saved);
  button.setAttribute('aria-pressed',String(saved));
  button.setAttribute('aria-label',saved?(state.language==='es'?'Quitar de favoritos':'Remove from favorites'):(state.language==='es'?'Añadir a favoritos':'Add to favorites'));
  button.title=button.getAttribute('aria-label');
}
function isCurrentFavorite(f){
  const c=state.resultContext, b=state.lastResult?.best_option;
  if(!c||!b)return false;
  return f.activity===c.activity && f.locationName===c.locationName
    && Number(f.score)===Number(b.score)
    && Number.isFinite(Date.parse(f.timestamp)) && Number.isFinite(Date.parse(b.timestamp))
    && Math.abs(Date.parse(f.timestamp)-Date.parse(b.timestamp))<1000
    && (f.latitude==null||c.latitude==null||Math.abs(Number(f.latitude)-Number(c.latitude))<0.0001)
    && (f.longitude==null||c.longitude==null||Math.abs(Number(f.longitude)-Number(c.longitude))<0.0001);
}
async function syncFavoriteStar(){
  if(!state.token||!state.lastResult?.best_option)return;
  const result=state.lastResult, token=state.token;
  const list=await Api.favorites(token);
  if(state.lastResult!==result||state.token!==token)return;
  state.savedFavoriteId=list.find(isCurrentFavorite)?._id||null;
  updateFavoriteStar();
}
async function favoriteCurrent(){
  if(!state.token){openAuth();return;}
  if(!state.lastResult?.best_option)return;
  const button=document.getElementById('btn-result-save');
  if(button.disabled)return;
  const currentResult=state.lastResult, currentToken=state.token;
  button.disabled=true;
  try{
    // A second click removes the saved favorite and restores the outline.
    if(state.savedFavoriteId){
      await Api.removeFavorite(currentToken,state.savedFavoriteId);
      if(state.lastResult===currentResult&&state.token===currentToken){
        state.savedFavoriteId=null;
        updateFavoriteStar();
        setStatus(state.language==='es'?'Eliminado de favoritos.':'Removed from favorites.');
      }
      return;
    }
    // Recheck server state, avoiding duplicate favorites after refresh/relogin.
    const existing=(await Api.favorites(currentToken)).find(isCurrentFavorite);
    if(existing){state.savedFavoriteId=existing._id;updateFavoriteStar();return;}
    if(!state.lastComparison)await fetchComparison();
    const b=currentResult.best_option, c=state.resultContext;
    const list=await Api.addFavorite(currentToken,{...c,score:b.score,label:b.label,timestamp:b.timestamp,comparison:state.lastComparison||[]});
    if(state.lastResult===currentResult&&state.token===currentToken){
      // The POST returns the whole favorites array. The appended document is the last item.
      // Avoid strict comparison of serialized dates/coordinates immediately after saving.
      const newest=Array.isArray(list)?list[list.length-1]:null;
      state.savedFavoriteId=newest?._id||null;
      if(!state.savedFavoriteId)throw new Error(state.language==='es'?'No se pudo confirmar el favorito guardado.':'Could not confirm saved favorite.');
      updateFavoriteStar();
      setStatus(state.language==='es'?'Añadido a favoritos.':'Added to favorites.');
    }
  }catch(e){setStatus(e.message);}finally{button.disabled=false;}
}
function openSettings(){if(!state.user){openAuth();return;}accountMenu(false);document.getElementById('settings-name').value=state.user.name;for(const [key,id] of [['coldTolerance','settings-cold'],['rainTolerance','settings-rain'],['windTolerance','settings-wind']])document.getElementById(id).value=state.user.preferences?.[key]??0.5;showScreen('screen-settings');}
async function saveSettings(e){e.preventDefault();try{const u=await Api.updateProfile(state.token,{name:document.getElementById('settings-name').value,preferences:{coldTolerance:Number(document.getElementById('settings-cold').value),rainTolerance:Number(document.getElementById('settings-rain').value),windTolerance:Number(document.getElementById('settings-wind').value)}});state.user=u;syncPreferences();applyTranslations();document.getElementById('settings-status').textContent=state.language==='es'?'Ajustes guardados.':'Settings saved.';}catch(e){document.getElementById('settings-status').textContent=e.message;}}
function logout(){state.savedFavoriteId=null;updateFavoriteStar();state.token=null;state.user=null;localStorage.removeItem('os-token');accountMenu(false);applyTranslations();showScreen('screen-home');}
let googleInitialized=false;
function initGoogle(){if(!window.google?.accounts?.id||googleInitialized)return;const clientId=CONFIG.GOOGLE_CLIENT_ID;if(!clientId){document.getElementById('google-help').hidden=false;document.getElementById('google-help').textContent=state.language==='es'?'Configura GOOGLE_CLIENT_ID para activar Google.':'Configure GOOGLE_CLIENT_ID to enable Google sign-in.';return;}googleInitialized=true;google.accounts.id.initialize({client_id:clientId,callback:async response=>{try{const data=await Api.google(response.credential);setSession(data);}catch(e){els['auth-error'].textContent=e.message;els['auth-error'].hidden=false;}}});google.accounts.id.renderButton(document.getElementById('google-signin'),{theme:'outline',size:'large',width:260,text:'continue_with'});}
const originalOpenAuth=openAuth;
openAuth=function(){originalOpenAuth();initGoogle();};
const originalSubmitAuth=submitAuth;
submitAuth=async function(e){e.preventDefault();els['auth-error'].hidden=true;try{const data=state.authMode==='register'?await Api.register({name:els['auth-name'].value,email:els['auth-email'].value,password:els['auth-password'].value}):await Api.login({email:els['auth-email'].value,password:els['auth-password'].value});setSession(data);}catch(e){els['auth-error'].textContent=e.message;els['auth-error'].hidden=false;}};
els['btn-calcular'].onclick=handleCalculate;
document.getElementById('btn-ver-comparativa').onclick=handleCompare;
for(const id of ['btn-back-home','btn-back-history','btn-back-favorites','btn-back-settings'])document.getElementById(id).onclick=()=>showScreen('screen-home');
document.getElementById('btn-back-result').onclick=()=>showScreen('screen-result');
document.getElementById('brand-home').onclick=e=>{e.preventDefault();showScreen('screen-home');};
document.getElementById('btn-save-result').onclick=saveCurrentResult;
document.getElementById('btn-result-save').onclick=favoriteCurrent;
updateFavoriteStar();
document.getElementById('btn-dismiss-save').onclick=()=>document.querySelector('.save-card').classList.add('dismissed');
document.getElementById('btn-history').onclick=openFavorites;
document.getElementById('btn-auth').onclick=()=>state.token?accountMenu(document.getElementById('account-menu').hidden):openAuth();
document.getElementById('menu-history').onclick=()=>{accountMenu(false);openHistory();};
document.getElementById('menu-settings').onclick=openSettings;
document.getElementById('menu-logout').onclick=logout;
document.addEventListener('click',e=>{if(!e.target.closest('.account-wrap'))accountMenu(false);});
document.getElementById('settings-form').onsubmit=saveSettings;
document.getElementById('auth-close').onclick=closeAuth;
els['tab-login'].onclick=()=>setAuthMode('login');els['tab-register'].onclick=()=>setAuthMode('register');els['auth-form'].onsubmit=submitAuth;
document.getElementById('btn-language').onclick=()=>{state.language=state.language==='en'?'es':'en';localStorage.setItem('os-language',state.language);applyTranslations();const visible=document.querySelector('[data-screen]:not([hidden])')?.id;if(visible==='screen-compare'&&state.lastComparison)renderComparison(state.lastComparison);else if(visible==='screen-favorites'&&state.token)openFavorites();else if(visible==='screen-history'&&state.token)openHistory();else if(visible==='screen-result'&&state.lastResult)renderResult(state.lastResult);updateFavoriteStar();};
renderActivityGrid();initMap();applyTranslations();
if(state.token)Api.me(state.token).then(u=>{state.user=u;syncPreferences();applyTranslations();syncFavoriteStar().catch(console.warn);}).catch(()=>{logout();});
