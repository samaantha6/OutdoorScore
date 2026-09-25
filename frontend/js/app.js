const state = {
  language: localStorage.getItem("os-language") || "en",
  activity: "senderismo", locationName: "Bilbao, Spain", latitude: 43.2630, longitude: -2.9350,
  lastResult: null, map: null, marker: null, authMode: "login", token: localStorage.getItem("os-token"), user: null,
};

const els = Object.fromEntries(["activity-grid","location-search","location-suggestions","selected-location-name","selected-location-coords","pref-cold","pref-rain","pref-wind","btn-calcular","home-error","result-breadcrumb","result-activity-title","result-location-title","score-arc","score-number","score-verdict","score-summary-text","metric-row","top3-list","ai-insights","day-bars","best-callout","status-line","auth-modal","auth-title","auth-subtitle","auth-form","auth-name","auth-email","auth-password","auth-submit","auth-error","tab-login","tab-register","history-list"].map(id=>[id,document.getElementById(id)]));
const CIRCUMFERENCE = 2 * Math.PI * 52;

const T = {
  en: { eyebrow:"OUTDOOR PLANNING", heroTitle:"Find your best moment outdoors.", heroSub:"Choose an activity, pick a place and get a weather-based score with useful recommendations.", activityTitle:"Choose an activity", locationTitle:"Pick a location", locationHint:"Search or click the map", calculate:"CALCULATE OUTDOORSCORE", preferences:"Adjust my preferences", cold:"Cold tolerance", rain:"Rain tolerance", wind:"Wind tolerance", yourResult:"YOUR RESULT", bestMoments:"Best moments", nextHours:"next hours", planAhead:"Plan ahead", compareHint:"Compare the next days and find the strongest window.", compareDays:"Compare days", saveTitle:"Keep this result", saveHint:"Create a free account to save this calculation and access it later.", saveResult:"Save result", notNow:"Not now", aiInsights:"AI insights", newCalculation:"New calculation", backResult:"Result", backHome:"Home", compareEyebrow:"FORECAST COMPARISON", compareTitle:"Which day looks best?", compareSub:"A quick view of the strongest score available each day.", historyEyebrow:"YOUR SAVED RESULTS", historyTitle:"History", signIn:"Sign in", register:"Create account", saveYourResult:"Save your result", saveSubtitle:"Sign in or create a free account to keep your calculation." },
  es: { eyebrow:"PLANIFICACIÓN AL AIRE LIBRE", heroTitle:"Encuentra tu mejor momento al aire libre.", heroSub:"Elige una actividad, selecciona un lugar y obtén una puntuación meteorológica con recomendaciones útiles.", activityTitle:"Elige una actividad", locationTitle:"Elige una ubicación", locationHint:"Busca o pulsa en el mapa", calculate:"CALCULAR OUTDOORSCORE", preferences:"Ajustar mis preferencias", cold:"Tolerancia al frío", rain:"Tolerancia a la lluvia", wind:"Tolerancia al viento", yourResult:"TU RESULTADO", bestMoments:"Mejores momentos", nextHours:"próximas horas", planAhead:"Planifica", compareHint:"Compara los próximos días y encuentra la franja más favorable.", compareDays:"Comparar días", saveTitle:"Guarda este resultado", saveHint:"Crea una cuenta gratuita para guardar este cálculo y consultarlo después.", saveResult:"Guardar resultado", notNow:"Ahora no", aiInsights:"Consejos con IA", newCalculation:"Nuevo cálculo", backResult:"Resultado", backHome:"Inicio", compareEyebrow:"COMPARATIVA DE PREVISIÓN", compareTitle:"¿Qué día parece mejor?", compareSub:"Vista rápida de la mejor puntuación disponible cada día.", historyEyebrow:"TUS RESULTADOS GUARDADOS", historyTitle:"Historial", signIn:"Iniciar sesión", register:"Crear cuenta", saveYourResult:"Guarda tu resultado", saveSubtitle:"Inicia sesión o crea una cuenta gratuita para conservar tu cálculo." }
};
function t(key){return T[state.language][key] || key;}
function activityMeta(){return ACTIVITIES.find(a=>a.key===state.activity);}
function activityName(){return activityMeta().name[state.language];}
function showScreen(id){document.querySelectorAll("[data-screen]").forEach(s=>s.hidden=s.id!==id); window.scrollTo({top:0,behavior:"smooth"});}
function setStatus(x){els["status-line"].textContent=x||"";}
function escapeHtml(v){return String(v??"").replace(/[&<>'"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]));}
function verdictClass(label){return label==="EXCELENTES"||label==="BUENAS"?"score-verdict--good":label==="REGULARES"?"score-verdict--ok":"score-verdict--bad";}
function verdictColor(label){return label==="EXCELENTES"||label==="BUENAS"?"#1B4332":label==="REGULARES"?"#BC6C25":"#C1483A";}
function verdictText(label){const en={EXCELENTES:`Excellent conditions for ${activityName().toLowerCase()}`,BUENAS:`Good conditions for ${activityName().toLowerCase()}`,REGULARES:`Fair conditions for ${activityName().toLowerCase()}`,MALAS:`Poor conditions for ${activityName().toLowerCase()}`}; const es={EXCELENTES:`Condiciones excelentes para ${activityName().toLowerCase()}`,BUENAS:`Buenas condiciones para ${activityName().toLowerCase()}`,REGULARES:`Condiciones regulares para ${activityName().toLowerCase()}`,MALAS:`Condiciones poco recomendables para ${activityName().toLowerCase()}`}; return (state.language==="es"?es:en)[label]||label;}
function formatHour(ts){return new Date(ts).toLocaleString(state.language==="es"?"es-ES":"en-GB",{weekday:"short",hour:"2-digit",minute:"2-digit"});}

function applyTranslations(){document.querySelectorAll("[data-i18n]").forEach(el=>el.textContent=t(el.dataset.i18n)); document.documentElement.lang=state.language; document.getElementById("btn-language").textContent=state.language==="en"?"ES":"EN"; document.getElementById("btn-auth").textContent=state.user?state.user.name:t("signIn"); els["location-search"].placeholder=state.language==="es"?"Busca una ciudad o lugar...":"Search a city or place..."; els["auth-name"].closest("label").style.display=state.authMode==="register"?"block":"none"; els["auth-title"].textContent=t("saveYourResult"); els["auth-subtitle"].textContent=t("saveSubtitle"); els["auth-submit"].textContent=state.authMode==="register"?t("register"):t("signIn"); els["tab-login"].textContent=t("signIn"); els["tab-register"].textContent=t("register"); renderActivityGrid();}
function renderActivityGrid(){els["activity-grid"].innerHTML=ACTIVITIES.map(a=>`<button class="activity-chip" type="button" role="option" aria-selected="${a.key===state.activity}"><span class="activity-chip__icon">${a.icon}</span><span>${a.name[state.language]}</span></button>`).join(""); els["activity-grid"].querySelectorAll("button").forEach((b,i)=>b.onclick=()=>{state.activity=ACTIVITIES[i].key;renderActivityGrid();});}

function initMap(){
  state.map=L.map("map",{zoomControl:true}).setView([state.latitude,state.longitude],11);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(state.map);
  state.marker=L.marker([state.latitude,state.longitude],{draggable:true}).addTo(state.map);
  state.marker.on("dragend",()=>{const p=state.marker.getLatLng(); selectLocation({latitude:p.lat,longitude:p.lng,name:state.language==="es"?"Ubicación seleccionada":"Selected location"},false);});
  state.map.on("click",e=>selectLocation({latitude:e.latlng.lat,longitude:e.latlng.lng,name:state.language==="es"?"Ubicación seleccionada":"Selected location"},false));
}
function selectLocation(place,fly=true){state.locationName=place.name||"Selected location";state.latitude=Number(place.latitude);state.longitude=Number(place.longitude);els["selected-location-name"].textContent=state.locationName+(place.country?`, ${place.country}`:"");els["selected-location-coords"].textContent=`${state.latitude.toFixed(4)}, ${state.longitude.toFixed(4)}`; if(state.marker)state.marker.setLatLng([state.latitude,state.longitude]); if(fly&&state.map)state.map.setView([state.latitude,state.longitude],13,{animate:true}); els["location-suggestions"].innerHTML="";}
let searchTimer;
els["location-search"].addEventListener("input",()=>{clearTimeout(searchTimer);const q=els["location-search"].value.trim();if(q.length<2){els["location-suggestions"].innerHTML="";return;}searchTimer=setTimeout(async()=>{try{const data=await Api.searchLocations(q);els["location-suggestions"].innerHTML=data.results.map((r,i)=>`<button type="button" data-index="${i}"><strong>${escapeHtml(r.name)}</strong><span>${escapeHtml([r.admin1,r.country].filter(Boolean).join(", "))}</span></button>`).join("");els["location-suggestions"].querySelectorAll("button").forEach((b,i)=>b.onclick=()=>selectLocation(data.results[i]));}catch(e){setStatus(e.message);}},300);});

async function handleCalculate(){els["home-error"].hidden=true;els["btn-calcular"].disabled=true;setStatus(state.language==="es"?"Consultando previsión…":"Checking forecast…");try{const r=await Api.getScore({activity:state.activity,locationName:state.locationName,latitude:state.latitude,longitude:state.longitude,coldTolerance:els["pref-cold"].value,rainTolerance:els["pref-rain"].value,windTolerance:els["pref-wind"].value});state.lastResult=r;renderResult(r);showScreen("screen-result");setStatus("");loadAI(r);}catch(e){els["home-error"].textContent=e.message;els["home-error"].hidden=false;setStatus("");}finally{els["btn-calcular"].disabled=false;}}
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
async function handleCompare(){setStatus(state.language==='es'?'Comparando días…':'Comparing days…');try{const r=await Api.compareDays({activity:state.activity,locationName:state.locationName,latitude:state.latitude,longitude:state.longitude});const max=Math.max(...r.days.map(d=>d.best_score),1);els["day-bars"].innerHTML=r.days.map(d=>`<div class="day-bar"><span class="day-bar__score">${d.best_score}</span><div class="day-bar__fill" style="height:${Math.max(10,d.best_score/max*100)}%"></div><span class="day-bar__label">${new Date(d.date).toLocaleDateString(state.language==='es'?'es-ES':'en-GB',{weekday:'short'}).toUpperCase()}</span></div>`).join('');const best=r.days.reduce((a,b)=>b.best_score>a.best_score?b:a);els["best-callout"].innerHTML=`${state.language==='es'?'Mejor franja disponible':'Strongest available window'}<br><strong>${formatHour(best.best_hour)} → ${best.best_score}/100</strong>`;showScreen('screen-compare');setStatus('');}catch(e){setStatus(e.message);}}

function openAuth(){els["auth-modal"].hidden=false;els["auth-error"].hidden=true;applyTranslations();}
function closeAuth(){els["auth-modal"].hidden=true;}
function setAuthMode(mode){state.authMode=mode;els["tab-login"].classList.toggle('active',mode==='login');els["tab-register"].classList.toggle('active',mode==='register');applyTranslations();}
async function submitAuth(e){e.preventDefault();els["auth-error"].hidden=true;try{const data=state.authMode==='register'?await Api.register({name:els["auth-name"].value,email:els["auth-email"].value,password:els["auth-password"].value}):await Api.login({email:els["auth-email"].value,password:els["auth-password"].value});state.token=data.token;state.user=data.user;localStorage.setItem('os-token',state.token);closeAuth();applyTranslations();if(state.lastResult)await saveCurrentResult();}catch(err){els["auth-error"].textContent=err.message;els["auth-error"].hidden=false;}}
async function saveCurrentResult(){if(!state.token||!state.lastResult)return;const b=state.lastResult.best_option;await Api.saveResult(state.token,{activity:state.activity,activityName:activityName(),locationName:state.locationName,latitude:state.latitude,longitude:state.longitude,score:b.score,label:b.label,timestamp:b.timestamp,insights:[]});setStatus(state.language==='es'?'Resultado guardado.':'Result saved.');}
async function openHistory(){if(!state.token){openAuth();return;}try{const items=await Api.history(state.token);els["history-list"].innerHTML=items.length?items.map(x=>`<article class="history-item"><div><strong>${escapeHtml(x.activityName||x.activity)}</strong><span>${escapeHtml(x.locationName||'')}</span></div><b>${x.score}/100</b><small>${new Date(x.createdAt||x.timestamp).toLocaleDateString(state.language==='es'?'es-ES':'en-GB')}</small></article>`).join(''):`<p class="muted">${state.language==='es'?'Todavía no tienes resultados guardados.':'You have no saved results yet.'}</p>`;showScreen('screen-history');}catch(e){localStorage.removeItem('os-token');state.token=null;openAuth();}}

els["btn-calcular"].onclick=handleCalculate;document.getElementById('btn-ver-comparativa').onclick=handleCompare;document.getElementById('btn-back-home').onclick=()=>showScreen('screen-home');document.getElementById('btn-back-result').onclick=()=>showScreen('screen-result');document.getElementById('btn-back-history').onclick=()=>showScreen('screen-home');document.getElementById('brand-home').onclick=e=>{e.preventDefault();showScreen('screen-home');};document.getElementById('btn-save-result').onclick=()=>state.token?saveCurrentResult():openAuth();document.getElementById('btn-result-save').onclick=()=>state.token?saveCurrentResult():openAuth();document.getElementById('btn-dismiss-save').onclick=()=>document.querySelector('.save-card').classList.add('dismissed');document.getElementById('btn-history').onclick=openHistory;document.getElementById('btn-auth').onclick=()=>state.token?openHistory():openAuth();document.getElementById('auth-close').onclick=closeAuth;els["tab-login"].onclick=()=>setAuthMode('login');els["tab-register"].onclick=()=>setAuthMode('register');els["auth-form"].onsubmit=submitAuth;document.getElementById('btn-language').onclick=()=>{state.language=state.language==='en'?'es':'en';localStorage.setItem('os-language',state.language);applyTranslations();};
renderActivityGrid();initMap();applyTranslations();
if(state.token)Api.me(state.token).then(u=>{state.user=u;applyTranslations();}).catch(()=>{localStorage.removeItem('os-token');state.token=null;});
