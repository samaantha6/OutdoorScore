# OutdoorScore

> ¿Cuándo y dónde es el mejor momento para salir al aire libre?

Aplicación web que calcula la idoneidad de las condiciones meteorológicas y
ambientales para distintas actividades al aire libre, con arquitectura de
microservicios (Node.js + Python) y datos abiertos en tiempo real.

Trabajo Fin — Desarrollo de Aplicaciones Web · Proyecto individual.

## Arquitectura

```
                     ┌─────────────────────────┐
                     │   Frontend SPA (HTML/JS) │
                     └────────────┬────────────┘
                                  │ fetch
                     ┌────────────▼────────────┐
                     │   API Gateway (Node.js)  │  :3000
                     │   enrutado · agregación  │
                     └──────┬─────────────┬─────┘
                            │             │
            ┌───────────────▼──┐   ┌──────▼──────────────┐
            │ User & Activity   │   │ Outdoor Analysis     │
            │ Service (Node.js) │   │ Service (Python)      │
            │ :4001             │   │ :8001                 │
            └──────┬────────────┘   └──────┬─────────────────┘
                   │                        │
            ┌──────▼──────┐        ┌────────▼────────────────┐
            │  MongoDB     │        │ APIs externas: meteo +   │
            │  :27017      │        │ calidad del aire (abiertas)│
            └──────────────┘        └──────────────────────────┘
```

## Componentes

| Carpeta | Stack | Responsabilidad |
|---|---|---|
| `frontend/` | HTML5 · CSS3 · JS vanilla (SPA) | Interfaz de usuario |
| `gateway/` | Node.js · Express | Punto único de entrada, enrutado hacia microservicios |
| `services/user-service/` | Node.js · Express · MongoDB | Usuarios, preferencias, favoritos |
| `services/analysis-service/` | Python · FastAPI | Cálculo del OutdoorScore, recomendaciones, comparativas |

## Puesta en marcha

### Opción A — Docker (recomendado)

```bash
docker compose up --build
```

Servicios disponibles:
- Frontend: http://localhost:8080
- API Gateway: http://localhost:3000
- User service (docs): http://localhost:4001/health
- Analysis service (Swagger): http://localhost:8001/docs

### Opción B — Manual (desarrollo)

**1. MongoDB** (necesitas Mongo corriendo en local, o usa Docker solo para esto: `docker run -p 27017:27017 mongo:7`)

**2. Analysis service (Python)**
```bash
cd services/analysis-service
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8001
```

**3. User service (Node.js)**
```bash
cd services/user-service
npm install
cp .env.example .env
npm run dev
```

**4. API Gateway**
```bash
cd gateway
npm install
cp .env.example .env
npm run dev
```

**5. Frontend**

Sirve `frontend/` con cualquier servidor estático, por ejemplo:
```bash
cd frontend
python -m http.server 8080
```
Abre http://localhost:8080

## Documentación de las APIs

- **Analysis Service**: OpenAPI/Swagger autogenerado en `/docs` (FastAPI).
- **User Service / Gateway**: pendiente de generar `openapi.yaml` (ver TODO).

## Endpoints principales

### Outdoor Analysis Service (Python)
- `POST /score` — calcula el OutdoorScore para actividad + ubicación
- `GET /forecast-score` — versión GET, consumida por el frontend
- `GET /activity/{type}/recommendations` — mejor momento (1ª/2ª/3ª opción)
- `GET /compare` — comparativa entre días

### User & Activity Service (Node.js)
- `POST /users` · `GET /users/{id}` · `PATCH /users/{id}`
- `POST /favorites` · `GET /favorites?userId=...` · `DELETE /favorites/{id}`

Todos estos endpoints se consumen a través del Gateway bajo el prefijo `/api/...`.

## Estado del proyecto (primera entrega)

- [x] Estructura de microservicios y Gateway funcional
- [x] Motor de cálculo del OutdoorScore (ponderado por actividad)
- [x] Integración con datos abiertos (Open-Meteo: meteo + calidad del aire)
- [x] CRUD de usuarios y favoritos con MongoDB
- [x] SPA con las 3 pantallas del sketch (Inicio, Resultado, Comparativas)
- [ ] Autenticación de usuarios (JWT) en el Gateway
- [ ] Catálogo relacional de actividades/ubicaciones (MySQL/PostgreSQL)
- [ ] Tests automatizados
- [ ] Documentación OpenAPI del User Service y del Gateway

## Notas técnicas

- El proveedor de datos abiertos usado por defecto es **Open-Meteo**
  (gratuito, sin API key), tal y como se describe en la slide 06. Es
  fácilmente sustituible por AEMET o un portal de datos abiertos regional
  cambiando únicamente `services/analysis-service/app/services/weather_client.py`.
- El algoritmo de scoring vive en `services/analysis-service/app/services/scoring.py`
  y usa curvas de idoneidad (triangular/lineal) ponderadas por actividad,
  ajustables mediante las preferencias del usuario (tolerancia al frío,
  lluvia y viento).
