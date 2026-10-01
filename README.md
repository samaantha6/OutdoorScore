# OutdoorScore

> Find the best time and place to enjoy the outdoors.

OutdoorScore is a responsive web application that combines open weather and air-quality data with activity-specific scoring to tell you whether it is a good moment for your outdoor activity. It is built as a set of microservices: an HTML5/JS single-page application, a Node.js API Gateway, a Node.js User Service, a Python/FastAPI Analysis Service and a MongoDB database.

## Table of contents

1. [Main features](#main-features)
2. [Architecture](#architecture)
3. [Quick start](#quick-start)
4. [Quick links](#quick-links)
5. [Environment variables](#environment-variables)
6. [AI insights and fallback chain](#ai-insights-and-fallback-chain)
7. [API reference (OpenAPI 3.0)](#api-reference-openapi-30)
8. [Data model](#data-model)
9. [External data sources](#external-data-sources)
10. [Project requirements checklist](#project-requirements-checklist)
11. [How to verify everything works](#how-to-verify-everything-works)
12. [Project structure](#project-structure)
13. [Troubleshooting](#troubleshooting)

## Main features

- **Single-page application (SPA)** in HTML5, CSS3 and vanilla JavaScript. Four screens (home, result, comparison, history) are switched without reloading the page.
- **English first**, with a complete Spanish UI toggle.
- **Desktop-first responsive design**, with a mobile layout for smaller screens.
- **Seven activities**: hiking, running, cycling, picnic, camping, photography and dog walking, each with its own scoring weights.
- **OutdoorScore from 0 to 100** based on temperature, precipitation, wind, humidity, air quality and UV, adjusted by the user's personal tolerance to cold, rain and wind.
- **Best three hours** and **multi-day comparison**.
- **Interactive map** using Leaflet + OpenStreetMap tiles: click the map or drag the pin to choose coordinates.
- **Location search with suggestions** backed by the Open-Meteo geocoding service.
- **AI insights** after every calculation, with automatic retries, backup models and a local fallback (see [AI insights and fallback chain](#ai-insights-and-fallback-chain)).
- **Optional accounts**: users can calculate without registering and choose to save a result afterwards. Registration/login uses JWT and passwords are hashed with bcrypt.
- **Saved result history** and favorites stored in MongoDB.
- **OpenAPI 3.0 documentation** (Swagger UI) served by the gateway.
- Fully containerised with Docker Compose.

## Architecture

```text
                         ┌──────────────────────────────┐
                         │ Responsive Frontend (SPA)     │
                         │ HTML5 + CSS3 + Vanilla JS    │
                         │ Leaflet map + bilingual UI    │
                         │ Nginx :8080                   │
                         └──────────────┬───────────────┘
                                        │ /api  (REST / JSON)
                         ┌──────────────▼───────────────┐
                         │ API Gateway :3000             │
                         │ Node.js + Express             │
                         │ Swagger UI: /docs             │
                         └───────────┬───────────┬───────┘
                                     │           │
                      ┌──────────────▼──┐    ┌──▼─────────────────┐
                      │ User Service    │    │ Analysis Service   │
                      │ Node.js+Express │    │ Python + FastAPI   │
                      │ :4001           │    │ :8001              │
                      └───────┬────────┘    └───────┬────────────┘
                              │                      │
                         ┌────▼─────┐       ┌────────▼───────────────┐
                         │ MongoDB   │       │ Open-Meteo (weather,   │
                         │ :27017    │       │ air quality, geocoding)│
                         └───────────┘       │ Gemini API / Groq (AI) │
                                             └────────────────────────┘
```

| Component | Technology | Port | Responsibility |
|---|---|---|---|
| Frontend | HTML5, CSS3, JavaScript, Leaflet, Nginx | 8080 | SPA, map, bilingual UI, auth/save flows |
| API Gateway | Node.js, Express, http-proxy-middleware, swagger-ui-express | 3000 | Single entry point (`/api`), routing, OpenAPI docs |
| User Service | Node.js, Express, Mongoose, JWT, bcrypt | 4001 | Accounts, authentication, favorites, saved history |
| Analysis Service | Python, FastAPI, Pydantic, httpx | 8001 | Weather retrieval, scoring, geocoding, AI insights |
| Database | MongoDB 7 | 27017 | Users, favorites and history (non-relational) |

## Quick start

Requirements: [Docker Desktop](https://www.docker.com/products/docker-desktop/) running.

1. Create a `.env` file in the project root (see [Environment variables](#environment-variables)).
2. Build and start everything:

```bash
docker compose up -d --build
```

3. Check that the 5 containers are running:

```bash
docker compose ps
```

Useful commands:

```bash
docker compose logs -f analysis-service        # follow the logs of one service
docker compose up -d --build analysis-service  # rebuild one service after code changes
docker compose up -d --force-recreate analysis-service  # apply .env changes
docker compose down                            # stop everything
docker compose down -v                         # stop everything AND delete the database
```

## Quick links

Once the containers are running, these are all the entry points:

| What | URL |
|---|---|
| **Web application (SPA)** | http://localhost:8080 |
| **API Gateway** (info) | http://localhost:3000 |
| Gateway health | http://localhost:3000/health |
| **OpenAPI 3.0 – Swagger UI (whole API)** | http://localhost:3000/docs |
| **OpenAPI 3.0 – JSON specification** | http://localhost:3000/openapi.json |
| User Service health (Node.js) | http://localhost:4001/health |
| Analysis Service health (Python) | http://localhost:8001/health |
| Analysis Service Swagger UI (FastAPI) | http://localhost:8001/docs |
| Analysis Service OpenAPI JSON | http://localhost:8001/openapi.json |
| Example call through the gateway | http://localhost:3000/api/geocode?q=bilbao |
| MongoDB | `mongodb://localhost:27017` (not a web page; use `mongosh`) |

Where to get API keys:

| Service | Link |
|---|---|
| Gemini API key (Google AI Studio) | https://aistudio.google.com/app/apikey |
| Groq API key (optional backup) | https://console.groq.com/keys |
| Groq supported models | https://console.groq.com/docs/models |
| Gemini models | https://ai.google.dev/gemini-api/docs/models |

## Environment variables

OutdoorScore uses a real `.env` file at the project root. It is intentionally ignored by Git so API keys and secrets are not uploaded to GitHub. **Never commit or publish `.env`.**

Template:

```dotenv
# ==============================
# Gemini AI (primary)
# ==============================
# https://aistudio.google.com/app/apikey
GEMINI_API_KEY=your_gemini_key
GEMINI_MODEL=gemini-3.8-flash
# Backup Gemini models, tried in order if the main one fails
GEMINI_FALLBACK_MODELS=gemini-3.5-flash-lite,gemini-3.6-flash

# ==============================
# Groq AI (optional backup provider)
# ==============================
# https://console.groq.com/keys
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b,openai/gpt-oss-120b

# ==============================
# User service / authentication
# ==============================
# Use a long random secret, e.g.  openssl rand -hex 32
JWT_SECRET=change-me-to-a-long-random-secret

# ==============================
# MongoDB
# ==============================
# Docker uses the service name "mongo" automatically.
MONGODB_URI=mongodb://mongo:27017/outdoorscore

# ==============================
# Service ports
# ==============================
PORT=8001
```

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Google AI Studio key. Enables AI-generated insights. Stays server-side; never sent to the browser. |
| `GEMINI_MODEL` | Main Gemini model (default `gemini-3.8-flash`). |
| `GEMINI_FALLBACK_MODELS` | Comma-separated backup Gemini models. |
| `GROQ_API_KEY` | Optional. Enables Groq as a second AI provider. |
| `GROQ_MODEL` | Comma-separated Groq models, tried in order. |
| `JWT_SECRET` | Secret used to sign authentication tokens. |
| `MONGODB_URI` | MongoDB connection string. |

Open-Meteo weather, air-quality and geocoding endpoints do not require an API key.

> Model names change over time. If a log line shows `HTTP 404` for a model, replace it in `.env` (no code changes needed) and run `docker compose up -d --force-recreate analysis-service`.

## AI insights and fallback chain

AI is used only to **explain** the result (three short insights). The score itself is always computed deterministically by the Analysis Service. To keep the experience reliable on free tiers, `POST /api/ai-insights` tries the following in order:

1. **In-memory cache** (20 minutes) for identical requests, to save quota.
2. **Gemini**, main model. Temporary overload errors (HTTP 5xx) are retried up to 3 times with increasing delay. Quota errors (HTTP 429) skip straight to the next model.
3. **Gemini backup models** from `GEMINI_FALLBACK_MODELS`.
4. **Groq** models from `GROQ_MODEL` (only if `GROQ_API_KEY` is set).
5. **Local deterministic explanation**, so the app never breaks when no AI is available.

The response includes a `provider` field (`gemini`, `groq` or `local-fallback`), and the Analysis Service logs every step with the `[AI]` prefix:

```bash
docker compose logs -f analysis-service
```

## API reference (OpenAPI 3.0)

The full specification is served by the gateway:

- Swagger UI: http://localhost:3000/docs
- JSON: http://localhost:3000/openapi.json (source file: `gateway/openapi.yaml`)

The Analysis Service also exposes its own FastAPI-generated documentation at http://localhost:8001/docs.

All endpoints below are reached through the gateway under `/api`.

### Analysis Service (Python)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/forecast-score` | Hourly OutdoorScore from the forecast (query: `activity`, `location_name` or `latitude`/`longitude`, tolerances) |
| POST | `/api/score` | Same calculation with a JSON body |
| GET | `/api/compare` | Best hour and score for each upcoming day |
| GET | `/api/activity/{type}/recommendations` | Semantic alias of `forecast-score` |
| GET | `/api/geocode?q=...` | Place search suggestions (Open-Meteo geocoding) |
| POST | `/api/ai-insights` | Three AI-generated insights explaining a score |

### User Service (Node.js)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | – | Create an account and return a JWT |
| POST | `/api/auth/login` | – | Authenticate and return a JWT |
| GET | `/api/auth/me` | Bearer | Current session user |
| GET | `/api/history` | Bearer | List saved calculations (max. 50) |
| POST | `/api/history` | Bearer | Save a calculation |
| POST | `/api/users` | – | Create a user |
| GET / PATCH | `/api/users/{id}` | – | Read / update a user and preferences |
| GET / POST | `/api/favorites` | – | List / add favorites |
| DELETE | `/api/favorites/{favoriteId}` | – | Remove a favorite |

## Data model

**MongoDB** (User Service, Mongoose):

- `users`: `name`, `email` (unique), `passwordHash` (bcrypt), `preferences { coldTolerance, rainTolerance, windTolerance }`, embedded `favorites[]` and embedded `history[]` (max. 50 items: activity, location, coordinates, score, label, timestamp, insights).
- `activities`: activity catalog (`key`, `name`, `icon`, `scoringWeights`).

**Calculation models** (Analysis Service, Pydantic, not persisted): `WeatherPoint` (temperature, precipitation probability, wind, humidity, UV, air quality index), `ScoreBreakdown` (six factor scores) and `HourlyScore` (score 0–100 and label `MALAS | REGULARES | BUENAS | EXCELENTES`).

## External data sources

| Source | Used for | API key |
|---|---|---|
| [Open-Meteo Forecast](https://open-meteo.com/) | Temperature, rain probability, wind, humidity, UV | No |
| [Open-Meteo Air Quality](https://open-meteo.com/en/docs/air-quality-api) | European air quality index | No |
| [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) | Place search | No |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Map tiles (with attribution) | No |
| [Gemini API](https://ai.google.dev/) | AI insights (primary) | Yes |
| [Groq](https://console.groq.com/) | AI insights (backup) | Yes |

Search suggestions use Open-Meteo geocoding instead of the public Nominatim autocomplete endpoint, which avoids using Nominatim's public service for client-side autocomplete.

## Project requirements checklist

| Requirement | Where |
|---|---|
| At least 2 RESTful microservices, one in Node.js and one in Python | `services/user-service` (Node.js) and `services/analysis-service` (Python/FastAPI) |
| Central API Gateway | `gateway/` (Node.js + Express) |
| Non-relational database | MongoDB 7 |
| HTML5 web interface | `frontend/` (SPA) |
| Programmatic interface based on OpenAPI 3.0 | http://localhost:3000/docs and http://localhost:8001/docs |
| External data | Open-Meteo, OpenStreetMap, Gemini/Groq |
| Reproducible deployment | `docker-compose.yml` (5 containers) |

## How to verify everything works

Commands for PowerShell (use `curl.exe`, not `curl`). On Linux/macOS use `curl`.

**1. Containers running**

```bash
docker compose ps
```

**2. Two microservices (Node.js and Python)**

```bash
curl.exe http://localhost:4001/health
curl.exe http://localhost:8001/health
```

**3. API Gateway as single entry point**

```bash
curl.exe http://localhost:3000/health
curl.exe "http://localhost:3000/api/geocode?q=bilbao"
```

The second call goes gateway → Python service → Open-Meteo.

**4. Node.js route through the gateway (and MongoDB)**

```bash
curl.exe -X POST http://localhost:3000/api/auth/register -H "Content-Type: application/json" -d "{\"name\":\"Test\",\"email\":\"test@example.com\",\"password\":\"123456\"}"
```

It must return a `token`. Then check the user was stored in MongoDB:

```bash
docker exec -it outdoorscore-mongo mongosh outdoorscore --eval "db.users.find({}, {passwordHash:0}).pretty()"
```

**5. OpenAPI 3.0**

Open http://localhost:3000/docs and http://localhost:8001/docs, or:

```bash
curl.exe http://localhost:3000/openapi.json
```

The response starts with `"openapi":"3.0.3"`.

**6. Web interface (SPA)**

Open http://localhost:8080, calculate a result, sign up, save it and open the history. Screens change without a page reload.

**7. External data and AI**

```bash
docker compose logs analysis-service
```

After a calculation you should see `forecast-score ... 200 OK` and `[AI] OK with gemini / ...`.

**8. Clean-slate test** (empty database, fresh build):

```bash
docker compose down -v
docker compose up -d --build
```

## Project structure

| Folder | Responsibility |
|---|---|
| `frontend/` | Responsive SPA, map, bilingual UI, auth/save flows |
| `gateway/` | API Gateway, routing and OpenAPI documentation (`openapi.yaml`) |
| `services/user-service/` | Accounts, JWT auth, favorites and saved history |
| `services/analysis-service/` | Weather retrieval, scoring, geocoding and AI insights |
| `docker-compose.yml` | MongoDB + all application services |

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| The web shows the default text instead of AI insights | Check `docker compose logs analysis-service`. `HTTP 503` = provider overloaded (retries and backup models handle it); `HTTP 429` = quota exhausted; `HTTP 404` = model name retired, update it in `.env`. |
| `No API keys configured` in the logs | `.env` is not in the project root (next to `docker-compose.yml`) or the keys are empty. |
| Changed `.env` but nothing happens | Run `docker compose up -d --force-recreate analysis-service`. |
| Changed code but nothing happens | Run `docker compose up -d --build <service>`. |
| Port already in use | Another program uses 3000, 4001, 8001, 8080 or 27017. Stop it or change the port mapping. |
| Docker connection error on Windows | Open Docker Desktop and wait until it is running. |
