"""
Cliente para las APIs externas de datos abiertos (slide 06):
 - Geocoding: nombre de ciudad -> lat/lon
 - Meteorológica: temperatura, lluvia, viento, humedad, UV (Open-Meteo, sin API key)
 - Calidad del aire: European AQI (Open-Meteo Air Quality, sin API key)

Usamos Open-Meteo porque es gratuito, sin registro y encaja con el requisito
de "datos abiertos en tiempo real" de la propuesta. Se puede sustituir por
AEMET / portales regionales sin tocar el resto del servicio, ya que este
módulo es el único punto de acoplamiento con proveedores externos.
"""
import httpx
from app.config import settings
from app.models import WeatherPoint


async def geocode_location(location_name: str) -> tuple[float, float]:
    """Resuelve un nombre de lugar ('Bilbao') a coordenadas."""
    async with httpx.AsyncClient(timeout=settings.request_timeout_seconds) as client:
        resp = await client.get(
            settings.geocoding_api_base_url,
            params={"name": location_name, "count": 1, "language": "es"},
        )
        resp.raise_for_status()
        data = resp.json()
        results = data.get("results")
        if not results:
            raise ValueError(f"No se encontró la ubicación: {location_name}")
        return results[0]["latitude"], results[0]["longitude"]


async def fetch_weather_and_air_quality(latitude: float, longitude: float) -> list[WeatherPoint]:
    """Obtiene la previsión horaria combinando meteo + calidad del aire."""
    async with httpx.AsyncClient(timeout=settings.request_timeout_seconds) as client:
        weather_resp, aqi_resp = await _fetch_both(client, latitude, longitude)

    weather_hourly = weather_resp["hourly"]
    aqi_hourly = aqi_resp.get("hourly", {}) if aqi_resp else {}
    aqi_by_time = dict(zip(aqi_hourly.get("time", []), aqi_hourly.get("european_aqi", [])))

    points: list[WeatherPoint] = []
    for i, ts in enumerate(weather_hourly["time"]):
        points.append(
            WeatherPoint(
                timestamp=ts,
                temperature_c=weather_hourly["temperature_2m"][i],
                precipitation_probability=weather_hourly["precipitation_probability"][i],
                wind_speed_kmh=weather_hourly["wind_speed_10m"][i],
                humidity_percent=weather_hourly["relative_humidity_2m"][i],
                uv_index=weather_hourly["uv_index"][i],
                air_quality_index=aqi_by_time.get(ts),
            )
        )
    return points


async def _fetch_both(client: httpx.AsyncClient, latitude: float, longitude: float):
    weather_params = {
        "latitude": latitude,
        "longitude": longitude,
        "hourly": "temperature_2m,precipitation_probability,wind_speed_10m,relative_humidity_2m,uv_index",
        "forecast_days": 3,
        "timezone": "auto",
    }
    aqi_params = {
        "latitude": latitude,
        "longitude": longitude,
        "hourly": "european_aqi",
        "forecast_days": 3,
        "timezone": "auto",
    }

    weather_resp = await client.get(settings.weather_api_base_url, params=weather_params)
    weather_resp.raise_for_status()

    try:
        aqi_resp = await client.get(settings.air_quality_api_base_url, params=aqi_params)
        aqi_resp.raise_for_status()
        aqi_json = aqi_resp.json()
    except httpx.HTTPError:
        aqi_json = None  # el score sigue funcionando sin calidad del aire (valor neutro)

    return weather_resp.json(), aqi_json
