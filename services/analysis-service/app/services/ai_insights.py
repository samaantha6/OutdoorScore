import asyncio
import json
import time

import httpx

from app.config import settings


def _fallback(
    language: str,
    activity: str,
    score: int,
    weather: dict,
    breakdown: dict,
):
    temperature = weather.get("temperature_c", 0)
    rain = weather.get("precipitation_probability", 0)
    wind = weather.get("wind_speed_kmh", 0)

    if language == "es":
        return [
            (
                f"La puntuación de {score}/100 está relacionada principalmente "
                f"con las condiciones meteorológicas disponibles para {activity}."
            ),
            (
                f"La temperatura es de {temperature:.0f} °C, la probabilidad "
                f"de lluvia es del {rain:.0f}% y el viento alcanza "
                f"{wind:.0f} km/h."
            ),
            (
                "Revisa la previsión antes de salir, especialmente si cambian "
                "la lluvia, el viento o la temperatura."
            ),
        ]

    return [
        (
            f"The {score}/100 score is mainly related to the weather "
            f"conditions available for {activity}."
        ),
        (
            f"Temperature is {temperature:.0f} °C, the chance of rain is "
            f"{rain:.0f}%, and wind speed is around {wind:.0f} km/h."
        ),
        (
            "Check the forecast again before heading out, especially if "
            "rain, wind or temperature conditions change."
        ),
    ]


def _extract_json_array(text: str):
    text = text.strip()

    if text.startswith("```"):
        lines = text.splitlines()

        if lines and lines[0].strip().startswith("```"):
            lines = lines[1:]

        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]

        text = "\n".join(lines).strip()

    start = text.find("[")
    end = text.rfind("]")

    if start == -1 or end == -1 or end <= start:
        raise ValueError("Gemini did not return a JSON array")

    return json.loads(text[start:end + 1])


def _build_prompt(
    language: str,
    activity: str,
    score: int,
    weather: dict,
    breakdown: dict,
):
    language_name = "Spanish" if language == "es" else "English"

    return f"""
You are the AI assistant inside OutdoorScore.

OutdoorScore evaluates weather conditions for outdoor activities.

Write exactly 3 concise and useful insights in {language_name}.

Rules:
- Use only the supplied data.
- Never invent weather values.
- Never invent location information.
- Never invent forecasts.
- Explain why the score has its value.
- Connect the weather conditions to the selected activity.
- Mention the most relevant positive or limiting factors.
- Use the factor scores when explaining the score.
- Do not repeat the same information in all three insights.
- Give practical advice based only on the supplied data.
- Do not use markdown.
- Do not use bullet points inside the strings.
- Return ONLY a valid JSON array.
- The JSON array must contain exactly 3 strings.

Insight 1:
Explain the main reasons behind the OutdoorScore.

Insight 2:
Explain what the conditions mean for the selected activity.

Insight 3:
Give a practical tip based strictly on the supplied data.

Selected activity:
{activity}

OutdoorScore:
{score}/100

Weather data:
{json.dumps(weather, ensure_ascii=False)}

Factor scores:
{json.dumps(breakdown, ensure_ascii=False)}
""".strip()


# ---------------------------------------------------------------------------
# Caché en memoria: evita repetir llamadas para los mismos datos
# ---------------------------------------------------------------------------
_CACHE: dict = {}
_CACHE_TTL_SECONDS = 20 * 60
_CACHE_MAX_ITEMS = 300

_RETRY_STATUSES = {500, 502, 503, 504}


def _cache_key(language, activity, score, weather, breakdown):
    return json.dumps(
        [language, activity, score, weather, breakdown],
        sort_keys=True,
        ensure_ascii=False,
        default=str,
    )


def _cache_get(key):
    item = _CACHE.get(key)
    if not item:
        return None
    saved_at, value = item
    if time.time() - saved_at > _CACHE_TTL_SECONDS:
        _CACHE.pop(key, None)
        return None
    return value


def _cache_set(key, value):
    if len(_CACHE) >= _CACHE_MAX_ITEMS:
        oldest = min(_CACHE, key=lambda k: _CACHE[k][0])
        _CACHE.pop(oldest, None)
    _CACHE[key] = (time.time(), value)


def _clean_insights(parsed):
    """Acepta ["a","b","c"] o {"insights": ["a","b","c"]}."""
    if isinstance(parsed, dict):
        parsed = parsed.get("insights", [])
    if not isinstance(parsed, list):
        raise ValueError("AI response is not a list")
    insights = [str(i).strip() for i in parsed if str(i).strip()]
    if len(insights) < 3:
        raise ValueError(f"AI returned only {len(insights)} insights")
    return insights[:3]


def _parse_text(text: str):
    text = text.strip()
    try:
        return _clean_insights(json.loads(text))
    except (ValueError, json.JSONDecodeError):
        return _clean_insights(_extract_json_array(text))


# ---------------------------------------------------------------------------
# Proveedores
# ---------------------------------------------------------------------------
async def _post_with_retry(client, url, headers, payload, label):
    """
    POST con reintentos.
    - 429 (cuota agotada): no se reintenta, se pasa al siguiente modelo.
    - 500/502/503/504 (saturado): hasta 3 intentos con espera creciente.
    """
    last_error = None

    for attempt in range(3):
        try:
            response = await client.post(url, headers=headers, json=payload)
        except (httpx.TimeoutException, httpx.TransportError) as error:
            last_error = error
            print(f"[AI] {label} network error (try {attempt + 1}): {error}")
            await asyncio.sleep(1.5 * (attempt + 1))
            continue

        print(f"[AI] {label} HTTP {response.status_code} (try {attempt + 1})")

        if response.status_code == 200:
            return response.json()

        if response.status_code in _RETRY_STATUSES:
            last_error = RuntimeError(f"HTTP {response.status_code}")
            await asyncio.sleep(1.5 * (attempt + 1))
            continue

        # 429, 400, 401, 403, 404...: reintentar no sirve
        raise RuntimeError(
            f"{label} HTTP {response.status_code}: {response.text[:200]}"
        )

    raise RuntimeError(f"{label} failed after retries: {last_error}")


async def _call_gemini(client, model, prompt):
    url = (
        "https://generativelanguage.googleapis.com/"
        f"v1beta/models/{model}:generateContent"
    )
    headers = {
        "x-goog-api-key": settings.gemini_api_key,
        "Content-Type": "application/json",
    }
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "responseMimeType": "application/json",
            "temperature": 0.4,
        },
    }

    data = await _post_with_retry(client, url, headers, payload, f"Gemini {model}")

    candidates = data.get("candidates", [])
    if not candidates:
        raise ValueError("Gemini returned no candidates")

    parts = candidates[0].get("content", {}).get("parts", [])
    text = "".join(
        p.get("text", "") for p in parts if isinstance(p, dict)
    ).strip()
    if not text:
        raise ValueError("Gemini returned empty text")

    return _parse_text(text)


async def _call_groq(client, model, prompt):
    url = "https://api.groq.com/openai/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.groq_api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "temperature": 0.4,
        "response_format": {"type": "json_object"},
        "messages": [
            {
                "role": "system",
                "content": (
                    'Return ONLY a JSON object like {"insights": '
                    '["...", "...", "..."]} with exactly 3 strings.'
                ),
            },
            {"role": "user", "content": prompt},
        ],
    }

    # Los modelos gpt-oss razonan antes de responder: con esfuerzo bajo
    # gastan menos tokens y responden más rápido.
    if "gpt-oss" in model:
        payload["reasoning_effort"] = "low"

    data = await _post_with_retry(client, url, headers, payload, f"Groq {model}")

    text = (
        data.get("choices", [{}])[0].get("message", {}).get("content", "")
    ).strip()
    if not text:
        raise ValueError("Groq returned empty text")

    return _parse_text(text)


def _split_models(value: str):
    return [m.strip() for m in (value or "").split(",") if m.strip()]


async def generate_insights(
    language: str,
    activity: str,
    score: int,
    weather: dict,
    breakdown: dict,
):
    """
    Genera los insights con IA, probando en orden:
      1. Caché
      2. Gemini (modelo principal y modelos de respaldo)
      3. Groq (si hay GROQ_API_KEY)
      4. Texto local (_fallback)

    Devuelve {"provider": "gemini" | "groq" | "local-fallback",
              "model": str | None, "insights": list[str]}
    """
    key = _cache_key(language, activity, score, weather, breakdown)
    cached = _cache_get(key)
    if cached:
        print("[AI] Cache hit.")
        return cached

    prompt = _build_prompt(language, activity, score, weather, breakdown)

    # Lista ordenada de (proveedor, modelo, función)
    attempts = []

    if settings.gemini_api_key:
        gemini_models = [settings.gemini_model] + _split_models(
            settings.gemini_fallback_models
        )
        seen = set()
        for model in gemini_models:
            if model and model not in seen:
                seen.add(model)
                attempts.append(("gemini", model, _call_gemini))

    if settings.groq_api_key:
        for model in _split_models(settings.groq_model):
            attempts.append(("groq", model, _call_groq))

    if not attempts:
        print("[AI] No API keys configured. Using local fallback.")

    async with httpx.AsyncClient(timeout=30) as client:
        for provider, model, func in attempts:
            try:
                print(f"[AI] Trying {provider} / {model}")
                insights = await func(client, model, prompt)
                result = {
                    "provider": provider,
                    "model": model,
                    "insights": insights,
                }
                _cache_set(key, result)
                print(f"[AI] OK with {provider} / {model}")
                return result
            except Exception as error:
                print(
                    f"[AI] {provider} / {model} failed: "
                    f"{type(error).__name__}: {error}"
                )

    print("[AI] All providers failed. Using local fallback.")
    return {
        "provider": "local-fallback",
        "model": None,
        "insights": _fallback(language, activity, score, weather, breakdown),
    }
