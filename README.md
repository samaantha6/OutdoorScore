# OutdoorScore

> Find the best time and place to enjoy the outdoors.

![Python](https://img.shields.io/badge/Python-FastAPI-28644E) ![Node.js](https://img.shields.io/badge/Node.js-Express-28644E) ![MongoDB](https://img.shields.io/badge/Database-MongoDB-28644E) ![Docker](https://img.shields.io/badge/Docker-Compose-28644E)

OutdoorScore is a bilingual web application that helps users decide when and where to enjoy outdoor activities. It combines weather forecasts, air quality and personal preferences into an activity-specific score from 0 to 100, recommends the best hours and days, and provides natural-language explanations using AI.

Developed by **Samantha Muñoz** as a university personal project, 2026–2027.

## Main features

- Seven activities: hiking, running, cycling, picnic, camping, photography and dog walking.
- Personalized scoring based on temperature, rain, wind, humidity, air quality and UV radiation.
- Adjustable tolerances to cold, rain and wind.
- Hourly forecasts, three recommended time slots and multi-day comparisons.
- Interactive Leaflet map and location search.
- AI-generated insights with Gemini, Groq and a deterministic local fallback.
- Optional accounts, email/password authentication and Google sign-in.
- Saved favorites, calculation history and profile preferences.
- Responsive single-page application in English and Spanish.
- REST APIs, OpenAPI documentation and Docker Compose deployment.

## Architecture

```mermaid
flowchart LR
    F[Frontend SPA / Nginx :8080] -->|REST / JSON| G[API Gateway / Express :3000]
    G --> U[User Service / Node.js :4001]
    G --> A[Analysis Service / FastAPI :8001]
    U --> M[(MongoDB :27017)]
    U --> O[Google Identity]
    A --> W[Open-Meteo APIs]
    A --> L[Gemini / Groq]
    F --> S[OpenStreetMap]
    F --> O
```

| Component | Technologies | Responsibility |
| --- | --- | --- |
| Frontend | HTML5, CSS3, vanilla JavaScript, Leaflet, Nginx | SPA, maps, results, authentication and bilingual interface |
| API Gateway | Node.js, Express, HTTP proxy, Swagger UI | Central REST entry point and API documentation |
| User Service | Node.js, Express, Mongoose, JWT, bcrypt, Google Auth Library | Accounts, preferences, favorites and history |
| Analysis Service | Python, FastAPI, Pydantic, httpx | Forecasts, scoring, geocoding, comparisons and AI insights |
| Database | MongoDB 7 | Persistent user data |

## Getting started

### Prerequisites

- Git (to clone the repository).
- Docker Desktop on Windows/macOS, or Docker Engine with the Compose plugin on Linux.
- An internet connection for container images, external forecasts, maps and optional AI services.
- Optional: Gemini and/or Groq API keys and a Google OAuth client ID.

Node.js, Python and MongoDB do not need to be installed separately when using Docker. The service Dockerfiles install the dependencies declared in `package.json` and `requirements.txt`.

### 1. Clone the repository

```bash
git clone https://github.com/samaantha6/OutdoorScore.git
cd OutdoorScore/src
```

All Docker Compose commands below must be executed from `src/`, where `docker-compose.yml` is located.

### 2. Configure the environment

Copy `.env.example` to `.env` inside `src/`.

**Windows (Command Prompt):**

```bat
copy .env.example .env
```

**PowerShell:**

```powershell
Copy-Item .env.example .env
```

**Linux/macOS:**

```bash
cp .env.example .env
```

Edit `.env` and replace the example `JWT_SECRET` with a long, random private value. The optional AI and Google credentials can be left empty for basic evaluation.

| Variable | Purpose | Required? |
| --- | --- | --- |
| `JWT_SECRET` | Signs application authentication tokens | Yes |
| `MONGODB_URI` | Database connection; default `mongodb://mongo:27017/outdoorscore` | Default provided |
| `GEMINI_API_KEY` | Gemini AI access | Optional |
| `GEMINI_MODEL` | Primary Gemini model | Optional; Compose default |
| `GEMINI_FALLBACK_MODELS` | Comma-separated alternative Gemini models | Optional |
| `GROQ_API_KEY` | Backup AI provider | Optional |
| `GROQ_MODEL` | Comma-separated Groq models | Optional |
| `GOOGLE_CLIENT_ID` | Google sign-in web client ID | Optional |

API keys can be obtained from [Google AI Studio](https://aistudio.google.com/app/apikey) and the [Groq Console](https://console.groq.com/keys). If using AI, select models available to your API account. Without API keys, the Analysis Service generates local explanations.

For Google sign-in, create a Web application OAuth client in Google Cloud, authorize `http://localhost:8080` as a JavaScript origin, and set the same client ID in `.env` and `frontend/js/config.js`. Standard email/password authentication does not require Google credentials.

Never commit `.env`, private API keys or JWT secrets. The public Google client ID is not a client secret.

### 3. Build and start the application

Make sure Docker is running, then execute:

```bash
docker compose up -d --build
docker compose ps
```

This starts five containers: MongoDB, User Service, Analysis Service, API Gateway and the Nginx frontend. Allow the services to finish initializing before testing them.

### 4. Open the web application

**[http://localhost:8080](http://localhost:8080)**

| Service | URL |
| --- | --- |
| Web application | http://localhost:8080 |
| API Gateway | http://localhost:3000 |
| Gateway Swagger UI | http://localhost:3000/docs |
| Gateway OpenAPI JSON | http://localhost:3000/openapi.json |
| Gateway health | http://localhost:3000/health |
| User Service health | http://localhost:4001/health |
| Analysis Service health | http://localhost:8001/health |
| FastAPI Swagger UI | http://localhost:8001/docs |
| FastAPI OpenAPI JSON | http://localhost:8001/openapi.json |
| MongoDB (database client) | `mongodb://localhost:27017` |

### 5. Stop or restart

```bash
docker compose down
docker compose up -d --build
```

To inspect logs:

```bash
docker compose logs -f
docker compose logs -f analysis-service
```

To apply environment changes, run `docker compose up -d --force-recreate`. MongoDB uses a named volume to preserve data between normal restarts. Do not use `docker compose down -v` unless you intend to delete the database volume.

## REST API

All application endpoints are accessible through the API Gateway at `http://localhost:3000/api`.

### Analysis Service

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/geocode?q=bilbao` | Search for locations |
| GET | `/api/forecast-score` | Calculate hourly scores and top three hours |
| POST | `/api/score` | Calculate scores from a JSON request |
| GET | `/api/compare` | Compare daily scores and best hours |
| POST | `/api/ai-insights` | Generate explanations for a score |

### User Service

| Method | Endpoint | Authentication |
| --- | --- | --- |
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/google` | Google ID token |
| GET / PATCH | `/api/auth/me` | Bearer JWT |
| GET / POST | `/api/history` | Bearer JWT |
| GET / POST | `/api/favorites` | Bearer JWT |
| DELETE | `/api/favorites/{favoriteId}` | Bearer JWT |

The gateway provides an OpenAPI specification in `src/gateway/openapi.yaml`. The FastAPI service also generates its own documentation. Some newer account endpoints may not yet be reflected in the gateway specification; the table above describes the current primary routes.

### Testing the APIs

Open these examples directly in a browser, or use `curl` (`curl.exe` on Windows):

```bash
curl http://localhost:3000/health
curl http://localhost:4001/health
curl http://localhost:8001/health
curl "http://localhost:3000/api/geocode?q=bilbao"
curl "http://localhost:3000/api/forecast-score?activity=running&latitude=43.263&longitude=-2.935"
curl "http://localhost:3000/api/compare?activity=running&latitude=43.263&longitude=-2.935"
```

For authenticated requests, register or log in through the application or the API, copy the returned token, and include it in the request header:

```bash
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" http://localhost:3000/api/favorites
```

For POST requests and detailed payload schemas, use Swagger UI. For Google authentication, use the web client to obtain a Google ID token.

## Data model

MongoDB stores user documents through Mongoose:

- **User:** name, unique email, optional bcrypt password hash, optional Google ID and personal tolerances.
- **Favorites:** activity, location, coordinates, score, label, timestamp and saved comparison data.
- **History:** saved calculations, explanations and comparison data; limited to the latest 50 items per user.

The Analysis Service uses Pydantic models for weather points, factor breakdowns and hourly/daily scores. These forecasts are processed for requests rather than persisted as a separate forecast database.

## Scoring and intelligent features

OutdoorScore calculates a weighted score using six environmental factors. Activity-specific weights and personal tolerances adapt the calculation to the user's needs. Hourly results are ranked to identify the best time slots, and daily comparisons summarize the available forecast.

The numerical score is produced by the deterministic scoring engine, not by an LLM. The AI component explains the result in natural language.

The explanation service uses an in-memory cache (20 minutes), retries for temporary provider errors, alternative Gemini models, Groq and a final local fallback. The response identifies the explanation provider, allowing the application to remain usable when LLM services are unavailable.

## External services

| Service | Purpose |
| --- | --- |
| [Open-Meteo Forecast](https://open-meteo.com/) | Hourly weather predictions |
| [Open-Meteo Air Quality](https://open-meteo.com/en/docs/air-quality-api) | European air quality index |
| [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) | Location search |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Interactive map tiles via Leaflet |
| [Gemini API](https://ai.google.dev/) | Primary AI explanations |
| [Groq](https://console.groq.com/) | Alternative AI explanations |
| [Google Identity](https://developers.google.com/identity) | Optional Google sign-in |

## Project structure

```text
OutdoorScore/
├── presentation/              # Final project presentation (PDF or PPTX)
├── src/
│   ├── frontend/               # HTML, CSS, JavaScript and assets
│   ├── gateway/                # Express gateway and OpenAPI specification
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   └── openapi.yaml
│   ├── services/
│   │   ├── analysis-service/   # Python / FastAPI
│   │   │   ├── app/
│   │   │   ├── Dockerfile
│   │   │   └── requirements.txt
│   │   └── user-service/       # Node.js / Express / Mongoose
│   │       ├── Dockerfile
│   │       └── package.json
│   ├── .env.example
│   ├── README.md
│   └── docker-compose.yml
├── .gitignore
└── README.md
```

## Demo and verification

A suggested evaluation flow:

1. Open the SPA and select an activity, personal tolerances and location.
2. Calculate the score and inspect the factor breakdown and recommended hours.
3. Read the AI explanation and compare upcoming days.
4. Register or log in, then save a result to favorites and check history/preferences.
5. Switch between English and Spanish.
6. Open Swagger UI and test a public endpoint; test a protected endpoint with a JWT.
7. Check container status and logs to verify the service interactions.

The final presentation is available in the [`presentation/`](presentation/) directory.

## Troubleshooting

| Issue | Solution |
| --- | --- |
| Docker daemon unavailable | Start Docker Desktop or the Docker Engine. |
| Compose configuration not found | Run commands from `OutdoorScore/src`. |
| JWT secret missing | Create `src/.env` and set `JWT_SECRET`. |
| No LLM-generated text | Check API credentials, model availability and service logs. Local fallback is available. |
| Google sign-in fails | Check both client ID settings and the authorized JavaScript origin. |
| Port already in use | Stop conflicting applications or containers. |
| Container name already in use after moving the project | Stop the old Compose project, e.g. `docker compose -p outdoorscore down`, then start the current project. Use the original project name if you need to retain its existing database volume. |
| Changes not reflected | Rebuild the relevant service or recreate containers after environment changes. |

## Limitations and future improvements

- Forecast accuracy depends on external providers; the score is guidance, not a safety guarantee.
- AI availability depends on provider quotas and configured models.
- This is a local academic prototype, not a hardened public production deployment. Legacy user routes require an authorization review before public deployment.
- Future work could include automated integration tests, updated API documentation, alerts, improved caching and a cloud deployment with HTTPS, managed secrets and a protected database.

## Author

**Samantha Muñoz** — Computer Engineering, University of Deusto.
