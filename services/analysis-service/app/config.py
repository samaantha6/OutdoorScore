"""
Configuración central del Outdoor Analysis Service.
Lee variables de entorno (ver .env.example) para las claves de las APIs
meteorológica y de calidad del aire.
"""
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "OutdoorScore - Analysis Service"
    port: int = 8001

    # API meteorológica (Open-Meteo no requiere API key; si usas otra, añade key aquí)
    weather_api_base_url: str = "https://api.open-meteo.com/v1/forecast"

    # API de calidad del aire (Open-Meteo Air Quality API)
    air_quality_api_base_url: str = "https://air-quality-api.open-meteo.com/v1/air-quality"

    # Geocoding para resolver "Bilbao" -> lat/lon
    geocoding_api_base_url: str = "https://geocoding-api.open-meteo.com/v1/search"

    request_timeout_seconds: float = 8.0

    # Optional Gemini API (Google AI Studio free tier when available).
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.8-flash"
    # Modelos de respaldo de Gemini, separados por comas (se prueban en orden).
    gemini_fallback_models: str = "gemini-3.5-flash-lite,gemini-3.6-flash"

    # Respaldo opcional: Groq (https://console.groq.com/keys, tiene plan gratuito).
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-20b,openai/gpt-oss-120b"

    class Config:
        env_file = ".env"


settings = Settings()
