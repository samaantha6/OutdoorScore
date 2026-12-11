"""
Endpoints RESTful del Outdoor Analysis Service (slide 04/05):
 POST /score                          -> cálculo puntual con lat/lon o nombre de lugar
 GET  /forecast-score                 -> previsión horaria completa (próximos días)
 GET  /activity/{type}/recommendations -> mejor momento (1ª, 2ª, 3ª opción)
 GET  /compare                        -> comparativa entre días para una actividad
"""
from fastapi import APIRouter, HTTPException, Query

from app.models import (
    ActivityType,
    ScoreRequest,
    ScoreResponse,
    CompareResponse,
    DailyComparison,
    AIInsightsRequest,
    AIInsightsResponse,
)
from app.services.weather_client import geocode_location, fetch_weather_and_air_quality
from app.services.scoring import calculate_hourly_score, rank_hourly_scores
from app.services.ai_insights import generate_insights

router = APIRouter()


async def _resolve_coordinates(location_name: str | None, lat: float | None, lon: float | None):
    if lat is not None and lon is not None:
        return lat, lon
    if location_name:
        return await geocode_location(location_name)
    raise HTTPException(status_code=400, detail="Debes indicar location_name o latitude/longitude")


@router.post("/score", response_model=ScoreResponse)
async def calculate_score(req: ScoreRequest):
    """Calcula el OutdoorScore para una actividad y ubicación, devolviendo
    el mejor momento y el top 3 de opciones (slide 07: '1ª, 2ª y 3ª opción')."""
    latitude, longitude = await _resolve_coordinates(req.location_name, req.latitude, req.longitude)

    try:
        weather_points = await fetch_weather_and_air_quality(latitude, longitude)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error consultando datos externos: {exc}")

    hourly_scores = [
        calculate_hourly_score(
            wp, req.activity,
            cold_tolerance=req.cold_tolerance,
            rain_tolerance=req.rain_tolerance,
            wind_tolerance=req.wind_tolerance,
        )
        for wp in weather_points
    ]
    ranked = rank_hourly_scores(hourly_scores)

    return ScoreResponse(
        activity=req.activity,
        location_name=req.location_name,
        latitude=latitude,
        longitude=longitude,
        best_option=ranked[0],
        top_3=ranked[:3],
        hourly_forecast=hourly_scores,
    )


@router.get("/forecast-score", response_model=ScoreResponse)
async def forecast_score(
    activity: ActivityType,
    location_name: str | None = Query(default=None),
    latitude: float | None = Query(default=None),
    longitude: float | None = Query(default=None),
    cold_tolerance: float = Query(default=0.5, ge=0, le=1),
    rain_tolerance: float = Query(default=0.5, ge=0, le=1),
    wind_tolerance: float = Query(default=0.5, ge=0, le=1),
):
    """Versión GET de /score, útil para consumo directo desde el frontend."""
    req = ScoreRequest(
        activity=activity,
        location_name=location_name,
        latitude=latitude,
        longitude=longitude,
        cold_tolerance=cold_tolerance,
        rain_tolerance=rain_tolerance,
        wind_tolerance=wind_tolerance,
    )
    return await calculate_score(req)


@router.get("/activity/{activity_type}/recommendations", response_model=ScoreResponse)
async def activity_recommendations(
    activity_type: ActivityType,
    location_name: str | None = Query(default=None),
    latitude: float | None = Query(default=None),
    longitude: float | None = Query(default=None),
):
    """Alias semántico de /forecast-score pensado para la ruta de la slide 04:
    GET /activity/{type}/recommendations"""
    return await forecast_score(activity_type, location_name, latitude, longitude, 0.5, 0.5, 0.5)


@router.get("/compare", response_model=CompareResponse)
async def compare_days(
    activity: ActivityType,
    location_name: str | None = Query(default=None),
    latitude: float | None = Query(default=None),
    longitude: float | None = Query(default=None),
    cold_tolerance: float = Query(default=0.5, ge=0, le=1),
    rain_tolerance: float = Query(default=0.5, ge=0, le=1),
    wind_tolerance: float = Query(default=0.5, ge=0, le=1),
):
    """Comparativa entre días para una misma ubicación (slide 03: 'Comparativas')."""
    latitude_r, longitude_r = await _resolve_coordinates(location_name, latitude, longitude)
    weather_points = await fetch_weather_and_air_quality(latitude_r, longitude_r)

    scores = [calculate_hourly_score(wp, activity, cold_tolerance=cold_tolerance, rain_tolerance=rain_tolerance, wind_tolerance=wind_tolerance) for wp in weather_points]

    by_day: dict[str, list] = {}
    for s in scores:
        day = s.timestamp.split("T")[0]
        by_day.setdefault(day, []).append(s)

    days = []
    for day, day_scores in sorted(by_day.items()):
        best = max(day_scores, key=lambda s: s.score)
        days.append(DailyComparison(date=day, best_score=best.score, best_hour=best.timestamp, label=best.label, average_score=round(sum(x.score for x in day_scores)/len(day_scores), 1), worst_score=min(x.score for x in day_scores), hours_analyzed=len(day_scores), weather=best.weather))

    return CompareResponse(activity=activity, location_name=location_name, days=days)


@router.get("/geocode")
async def geocode(q: str, count: int = Query(default=5, ge=1, le=8)):
    """Search places for the location picker using Open-Meteo's geocoder."""
    from app.config import settings
    import httpx
    async with httpx.AsyncClient(timeout=settings.request_timeout_seconds) as client:
        response = await client.get(settings.geocoding_api_base_url, params={"name": q, "count": count, "language": "en", "format": "json"})
        response.raise_for_status()
        data = response.json()
    return {"results": [{"name": r.get("name"), "country": r.get("country"), "admin1": r.get("admin1"), "latitude": r.get("latitude"), "longitude": r.get("longitude")} for r in data.get("results", [])]}


@router.post("/ai-insights", response_model=AIInsightsResponse)
async def ai_insights(req: AIInsightsRequest):
    result = await generate_insights(req.language, req.activity.value, req.score, req.weather.model_dump(), req.breakdown.model_dump())
    return AIInsightsResponse(**result)
