"""
Outdoor Analysis Service (Python + FastAPI) - slide 04/05.
Microservicio responsable del cálculo del OutdoorScore y las recomendaciones.
Documentado automáticamente en OpenAPI 3.0 -> /docs (Swagger UI) y /openapi.json
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import score

app = FastAPI(
    title=settings.app_name,
    description="Cálculo del índice OutdoorScore y recomendaciones de actividades al aire libre",
    version="1.0.0",
)

# CORS abierto para que el API Gateway (Node.js) pueda consumir el servicio
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(score.router, tags=["score"])


@app.get("/health", tags=["health"])
async def health_check():
    return {"status": "ok", "service": settings.app_name}
