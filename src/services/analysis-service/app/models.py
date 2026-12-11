"""
Esquemas Pydantic para el Outdoor Analysis Service.
Corresponden a las actividades y factores descritos en las slides 03-06:
senderismo, running, ciclismo, picnic, camping, fotografía, paseo con el perro.
"""
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class ActivityType(str, Enum):
    SENDERISMO = "senderismo"
    RUNNING = "running"
    CICLISMO = "ciclismo"
    PICNIC = "picnic"
    CAMPING = "camping"
    FOTOGRAFIA = "fotografia"
    PASEO_PERRO = "paseo_perro"


class WeatherPoint(BaseModel):
    """Snapshot meteorológico + calidad del aire para una hora concreta."""
    timestamp: str
    temperature_c: float
    precipitation_probability: float = Field(ge=0, le=100)
    wind_speed_kmh: float
    humidity_percent: float = Field(ge=0, le=100)
    uv_index: float
    air_quality_index: Optional[float] = None  # European AQI (0-100+)


class ScoreRequest(BaseModel):
    activity: ActivityType
    location_name: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    # Preferencias del usuario (slide 3: tolerancia al frío, lluvia, viento)
    cold_tolerance: float = Field(default=0.5, ge=0, le=1)
    rain_tolerance: float = Field(default=0.5, ge=0, le=1)
    wind_tolerance: float = Field(default=0.5, ge=0, le=1)


class ScoreBreakdown(BaseModel):
    temperature: float
    precipitation: float
    wind: float
    humidity: float
    air_quality: float
    uv: float


class HourlyScore(BaseModel):
    timestamp: str
    score: int
    label: str  # "MALAS" | "REGULARES" | "BUENAS" | "EXCELENTES"
    weather: WeatherPoint
    breakdown: ScoreBreakdown


class ScoreResponse(BaseModel):
    activity: ActivityType
    location_name: Optional[str]
    latitude: float
    longitude: float
    best_option: HourlyScore
    top_3: list[HourlyScore]
    hourly_forecast: list[HourlyScore]


class DailyComparison(BaseModel):
    date: str
    best_score: int
    best_hour: str
    label: str
    average_score: float | None = None
    worst_score: int | None = None
    hours_analyzed: int | None = None
    weather: WeatherPoint | None = None


class CompareResponse(BaseModel):
    activity: ActivityType
    location_name: Optional[str]
    days: list[DailyComparison]


class AIInsightsRequest(BaseModel):
    language: str = "en"
    activity: ActivityType
    score: int = Field(ge=0, le=100)
    weather: WeatherPoint
    breakdown: ScoreBreakdown

class AIInsightsResponse(BaseModel):
    provider: str
    insights: list[str]
