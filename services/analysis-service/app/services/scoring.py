"""
Motor de cálculo del OutdoorScore.

Cada actividad tiene "pesos" distintos para cada factor (slide 03/04:
"Puntuación 0-100 ponderada según temperatura, lluvia, viento, humedad y
calidad del aire, adaptada a cada actividad").

Para cada factor se calcula una sub-puntuación 0-100 mediante una función
de idoneidad (curva), y luego se combina con una media ponderada según
los pesos de la actividad. Las tolerancias del usuario (cold/rain/wind)
desplazan el "punto óptimo" de las curvas.
"""
from app.models import ActivityType, WeatherPoint, ScoreBreakdown, HourlyScore

# Pesos por actividad: deben sumar 1.0
ACTIVITY_WEIGHTS: dict[ActivityType, dict[str, float]] = {
    ActivityType.SENDERISMO: {"temperature": 0.25, "precipitation": 0.30, "wind": 0.15, "humidity": 0.10, "air_quality": 0.10, "uv": 0.10},
    ActivityType.RUNNING: {"temperature": 0.30, "precipitation": 0.20, "wind": 0.15, "humidity": 0.15, "air_quality": 0.15, "uv": 0.05},
    ActivityType.CICLISMO: {"temperature": 0.20, "precipitation": 0.30, "wind": 0.25, "humidity": 0.05, "air_quality": 0.15, "uv": 0.05},
    ActivityType.PICNIC: {"temperature": 0.25, "precipitation": 0.35, "wind": 0.15, "humidity": 0.05, "air_quality": 0.10, "uv": 0.10},
    ActivityType.CAMPING: {"temperature": 0.25, "precipitation": 0.30, "wind": 0.20, "humidity": 0.10, "air_quality": 0.10, "uv": 0.05},
    ActivityType.FOTOGRAFIA: {"temperature": 0.15, "precipitation": 0.25, "wind": 0.10, "humidity": 0.05, "air_quality": 0.20, "uv": 0.25},
    ActivityType.PASEO_PERRO: {"temperature": 0.25, "precipitation": 0.30, "wind": 0.15, "humidity": 0.10, "air_quality": 0.15, "uv": 0.05},
}

# Temperatura óptima base (°C) antes de aplicar tolerancia al frío
BASE_OPTIMAL_TEMP: dict[ActivityType, float] = {
    ActivityType.SENDERISMO: 18,
    ActivityType.RUNNING: 14,
    ActivityType.CICLISMO: 16,
    ActivityType.PICNIC: 22,
    ActivityType.CAMPING: 18,
    ActivityType.FOTOGRAFIA: 16,
    ActivityType.PASEO_PERRO: 17,
}


def _triangular_score(value: float, optimal: float, tolerance_range: float) -> float:
    """Curva triangular: 100 en el óptimo, decae linealmente hasta 0 en +/- tolerance_range."""
    distance = abs(value - optimal)
    score = 100 * (1 - distance / tolerance_range)
    return max(0.0, min(100.0, score))


def _score_temperature(temp_c: float, activity: ActivityType, cold_tolerance: float) -> float:
    optimal = BASE_OPTIMAL_TEMP[activity]
    # cold_tolerance alto -> desplaza el óptimo hacia temperaturas más bajas y amplía el rango
    adjusted_optimal = optimal - (cold_tolerance - 0.5) * 8
    tolerance_range = 14 + cold_tolerance * 6
    return _triangular_score(temp_c, adjusted_optimal, tolerance_range)


def _score_precipitation(prob_percent: float, rain_tolerance: float) -> float:
    # A mayor tolerancia, la penalización por lluvia es menos agresiva
    effective_prob = prob_percent * (1 - rain_tolerance * 0.5)
    return max(0.0, 100 - effective_prob * 1.1)


def _score_wind(speed_kmh: float, wind_tolerance: float) -> float:
    threshold = 15 + wind_tolerance * 20  # km/h a partir del cual empieza a penalizar fuerte
    if speed_kmh <= threshold * 0.4:
        return 100.0
    penalty = (speed_kmh - threshold * 0.4) * (100 / (threshold * 0.8))
    return max(0.0, 100 - penalty)


def _score_humidity(humidity_percent: float) -> float:
    return _triangular_score(humidity_percent, optimal=55, tolerance_range=45)


def _score_air_quality(aqi: float | None) -> float:
    if aqi is None:
        return 80.0  # valor neutro si no hay dato disponible
    # European AQI: 0-20 muy bueno ... 100+ muy malo
    return max(0.0, 100 - aqi)


def _score_uv(uv_index: float, activity: ActivityType) -> float:
    if activity == ActivityType.FOTOGRAFIA:
        # Para fotografía, UV moderado-bajo favorece "horas doradas"
        return _triangular_score(uv_index, optimal=2, tolerance_range=6)
    if uv_index <= 3:
        return 100.0
    return max(0.0, 100 - (uv_index - 3) * 12)


def _label_for_score(score: int) -> str:
    if score >= 80:
        return "EXCELENTES"
    if score >= 60:
        return "BUENAS"
    if score >= 40:
        return "REGULARES"
    return "MALAS"


def calculate_hourly_score(
    weather: WeatherPoint,
    activity: ActivityType,
    cold_tolerance: float = 0.5,
    rain_tolerance: float = 0.5,
    wind_tolerance: float = 0.5,
) -> HourlyScore:
    """Calcula el OutdoorScore (0-100) para una actividad en un instante dado."""
    weights = ACTIVITY_WEIGHTS[activity]

    breakdown = ScoreBreakdown(
        temperature=_score_temperature(weather.temperature_c, activity, cold_tolerance),
        precipitation=_score_precipitation(weather.precipitation_probability, rain_tolerance),
        wind=_score_wind(weather.wind_speed_kmh, wind_tolerance),
        humidity=_score_humidity(weather.humidity_percent),
        air_quality=_score_air_quality(weather.air_quality_index),
        uv=_score_uv(weather.uv_index, activity),
    )

    total = (
        breakdown.temperature * weights["temperature"]
        + breakdown.precipitation * weights["precipitation"]
        + breakdown.wind * weights["wind"]
        + breakdown.humidity * weights["humidity"]
        + breakdown.air_quality * weights["air_quality"]
        + breakdown.uv * weights["uv"]
    )
    final_score = round(total)

    return HourlyScore(
        timestamp=weather.timestamp,
        score=final_score,
        label=_label_for_score(final_score),
        weather=weather,
        breakdown=breakdown,
    )


def rank_hourly_scores(scores: list[HourlyScore]) -> list[HourlyScore]:
    return sorted(scores, key=lambda s: s.score, reverse=True)
