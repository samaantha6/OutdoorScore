import json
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


async def generate_insights(
    language: str,
    activity: str,
    score: int,
    weather: dict,
    breakdown: dict,
):
    """
    Generate OutdoorScore AI insights using Gemini.

    Returns:
        {
            "provider": "gemini" | "local-fallback",
            "model": str | None,
            "insights": list[str]
        }
    """

    api_key = settings.gemini_api_key

    if not api_key:
        print("[AI] GEMINI_API_KEY is missing. Using local fallback.")

        return {
            "provider": "local-fallback",
            "model": None,
            "insights": _fallback(
                language,
                activity,
                score,
                weather,
                breakdown,
            ),
        }

    model = settings.gemini_model or "gemini-3.8-flash"

    print(f"[AI] Calling Gemini model: {model}")

    prompt = _build_prompt(
        language,
        activity,
        score,
        weather,
        breakdown,
    )

    url = (
        "https://generativelanguage.googleapis.com/"
        f"v1beta/models/{model}:generateContent"
    )

    payload = {
        "contents": [
            {
                "parts": [
                    {
                        "text": prompt,
                    }
                ]
            }
        ]
    }

    headers = {
        "x-goog-api-key": api_key,
        "Content-Type": "application/json",
    }

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(
                url,
                headers=headers,
                json=payload,
            )

        print(f"[AI] Gemini HTTP status: {response.status_code}")

        response.raise_for_status()

        data = response.json()

        candidates = data.get("candidates", [])

        if not candidates:
            raise ValueError("Gemini returned no candidates")

        content = candidates[0].get("content", {})
        parts = content.get("parts", [])

        if not parts:
            raise ValueError("Gemini returned no content parts")

        text_parts = []

        for part in parts:
            if isinstance(part, dict):
                part_text = part.get("text")

                if part_text:
                    text_parts.append(part_text)

        text = "".join(text_parts).strip()

        if not text:
            raise ValueError("Gemini returned empty text")

        print(f"[AI] Gemini raw response: {text}")

        insights = _extract_json_array(text)

        if not isinstance(insights, list):
            raise ValueError("Gemini response is not a list")

        insights = [
            str(item).strip()
            for item in insights
            if str(item).strip()
        ]

        if len(insights) < 3:
            raise ValueError(
                f"Gemini returned only {len(insights)} insights"
            )

        insights = insights[:3]

        print("[AI] Gemini response accepted successfully.")

        return {
            "provider": "gemini",
            "model": model,
            "insights": insights,
        }

    except Exception as error:
        print(
            "[AI] Gemini request failed, using local fallback: "
            f"{type(error).__name__}: {error}"
        )

        return {
            "provider": "local-fallback",
            "model": None,
            "insights": _fallback(
                language,
                activity,
                score,
                weather,
                breakdown,
            ),
        }