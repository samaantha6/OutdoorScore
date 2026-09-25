# OutdoorScore

> Find the best time and place to enjoy the outdoors.

OutdoorScore is a responsive web application that combines open weather and air-quality data with activity-specific scoring. The project keeps the original microservice architecture (HTML5/JS SPA + Node.js Gateway + Node.js User Service + Python/FastAPI Analysis Service + MongoDB) and adds a richer desktop-first interface that adapts to mobile.

## Main features

- **English first**, with a complete Spanish UI toggle.
- **Desktop-first responsive design**, with a mobile layout for smaller screens.
- Activity selection: hiking, running, cycling, picnic, camping, photography and dog walking.
- **Interactive map** using Leaflet + OpenStreetMap tiles: click the map or drag the pin to choose coordinates.
- **Location search with suggestions** backed by the Open-Meteo geocoding service.
- Weather + air-quality OutdoorScore from 0–100, activity-specific weights and personal tolerances.
- Best three hours and multi-day comparison.
- **Optional AI insights** after every calculation. The analysis service can use the Gemini API through a server-side key; without a key the app keeps working with a deterministic local explanation fallback.
- **Optional accounts**: users can calculate without registering. After a result, they can choose to save it. Registration/login uses JWT and passwords are hashed with bcrypt.
- Saved result history in MongoDB.
- Docker architecture is preserved.

## Architecture

```text
                         ┌──────────────────────────────┐
                         │ Responsive Frontend           │
                         │ HTML5 + CSS3 + Vanilla JS    │
                         │ Leaflet map + bilingual UI    │
                         └──────────────┬───────────────┘
                                        │ /api
                         ┌──────────────▼───────────────┐
                         │ API Gateway :3000             │
                         │ Node.js + Express             │
                         └───────────┬───────────┬───────┘
                                     │           │
                      ┌──────────────▼──┐    ┌──▼─────────────────┐
                      │ User Service    │    │ Analysis Service   │
                      │ Node + MongoDB  │    │ Python + FastAPI   │
                      │ :4001           │    │ :8001              │
                      └───────┬────────┘    └───────┬────────────┘
                              │                      │
                         ┌────▼─────┐       ┌────────▼───────────┐
                         │ MongoDB   │       │ Open-Meteo         │
                         │ :27017    │       │ + optional Gemini │
                         └───────────┘       └────────────────────┘
```

## Run with Docker

```bash
docker compose up --build
```

- Frontend: http://localhost:8080
- Gateway: http://localhost:3000
- User service: http://localhost:4001/health
- Analysis service Swagger: http://localhost:8001/docs

### Optional AI setup

The Gemini API currently provides a Free tier for supported models/projects, subject to its current rate limits. Create a key in Google AI Studio and export it before starting Docker:

```bash
export GEMINI_API_KEY="your-key"
export GEMINI_MODEL="gemini-3.8-flash"
docker compose up --build
```

The key stays server-side in the Analysis Service; it is never placed in the frontend.

## API additions

### Analysis Service

- `GET /geocode?q=...` — location suggestions.
- `POST /ai-insights` — concise AI explanations of the calculated score.
- Existing `/score`, `/forecast-score`, `/compare` endpoints remain available.

### User Service

- `POST /auth/register` — create account and return JWT.
- `POST /auth/login` — authenticate and return JWT.
- `GET /auth/me` — validate the current session.
- `GET /history` — list saved calculations for the authenticated user.
- `POST /history` — save a calculation.
- Existing users/favorites routes remain available.

## Location provider note

The search suggestions use Open-Meteo geocoding instead of the public Nominatim autocomplete endpoint. This avoids using Nominatim's public service for client-side autocomplete. The map itself uses OpenStreetMap tiles and displays the required attribution.

## Project structure

| Folder | Responsibility |
|---|---|
| `frontend/` | Responsive SPA, map, bilingual UI, auth/save flows |
| `gateway/` | API Gateway and routing |
| `services/user-service/` | Accounts, JWT auth, favorites and saved history |
| `services/analysis-service/` | Weather retrieval, scoring, geocoding and AI insights |
| `docker-compose.yml` | MongoDB + all application services |

The original project files and Docker setup are retained; the new functionality is layered onto the existing architecture.

## Environment variables

OutdoorScore uses a real `.env` file at the project root. It is intentionally ignored by Git so API keys and secrets are not uploaded to GitHub.

Before starting Docker, edit `.env` and set:

- `GEMINI_API_KEY`: your Google AI Studio Gemini API key. This enables real AI-generated insights after a calculation.
- `GEMINI_MODEL`: `gemini-3.8-flash` by default.
- `JWT_SECRET`: a long random secret used to sign authentication tokens.
- `MONGODB_URI`: `mongodb://mongo:27017/outdoorscore` for Docker.

Open-Meteo weather, air-quality and geocoding endpoints used by the application do not require an API key.

Create a Gemini API key in Google AI Studio: https://aistudio.google.com/app/apikey

Do not commit or publish `.env`.
