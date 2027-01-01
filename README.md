# Linksy 🔗

**Live demo:** https://linksy-fronntend.onrender.com

A containerized URL-shortening application built with Java 25, Spring Boot, React, Nginx, PostgreSQL, and Redis. The backend uses Spring Data JPA/Hibernate and is designed to run with Supabase PostgreSQL. The frontend is a Vite/React single-page application served by an unprivileged Nginx container.

## Features

- Short links with random 7-character codes, custom aliases and expiry dates
- Sign-in with email or Google (Supabase Auth), with password reset
- Private link list with click counts and deletion
- Redis caching for faster repeat redirects
- Redis-based rate limiting, and friendly pages for missing or expired links

## Architecture

```text
                         Browser
                            |
                            v
                Frontend container (Nginx)
                React static assets + proxy
                      |             |
                /api/*|             |/{shortCode}
                      +------+------+
                             |
                             v
                   Backend container
                 Spring Boot REST API
                      +------+------+
                      |             |
                      v             v
                    Redis   Supabase PostgreSQL
```

- **Frontend:** React 19 + Vite, responsive dashboard, URL creation, custom aliases, expiry dates, link list, click totals, search, and status filters.
- **Edge/reverse proxy:** Nginx serves static assets, applies a per-IP request limit to link creation, and forwards API and short-code redirect requests to Spring Boot.
- **Backend:** Java 25, Spring Boot 4.1, Spring Data JPA, Hibernate, validation, and centralized exception handling.
- **Cache:** Redis stores recently used short links for up to one hour, never longer than the link's expiry. Deleting a link removes it from the cache.
- **Rate limiting:** Link creation is limited to 20 per minute per client and 200 per minute in total, counted in Redis.
- **Fallback:** If Redis is unavailable, redirects read from the database and the backend's rate limit is skipped.
- **Database:** Supabase PostgreSQL in deployment; H2 remains available for direct local backend development.
- **Containers:** Separate multi-stage Docker images for frontend and backend, connected through a private Docker network in Compose.

## API

| Method | Path | Access |
|---|---|---|
| `POST` | `/api/shorten` | Public, rate limited. Signed-in users own the link. |
| `GET` | `/api/urls` | Signed in: your latest 200 links |
| `DELETE` | `/api/urls/{shortCode}` | Signed in: owner only |
| `GET` | `/api/config` | Public Supabase settings |
| `GET` | `/api/health` | Health check |
| `GET` | `/{shortCode}` | Redirects to the original URL |

Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` on the backend. Run tests with `./mvnw test`.

## Run with Docker Compose

1. Install Docker Desktop (Windows/macOS) or Docker Engine + Compose plugin (Linux).

2. Copy the example environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Edit `.env` and provide the Supabase PostgreSQL **session pooler** JDBC URL, username, and password.

4. Set `APP_BASE_URL` to the public origin where Nginx is reachable. For local Compose, use:

   ```text
   APP_BASE_URL=http://localhost:8080
   ```

5. Build and start both containers:

   ```bash
   docker compose up --build -d
   ```

6. Open `http://localhost:8080`. The dashboard loads directly.

7. View logs or stop the stack:

   ```bash
   docker compose logs -f
   docker compose down
   ```

The backend is not published directly to the host; only Nginx is exposed. The two services communicate over a private Compose network. The backend health check verifies that Spring Boot and its database-backed URL endpoint are responding before Nginx is started.

## Deploy the two containers separately

Build and publish these images independently:

- **Backend image:** Build from the repository root using `Dockerfile`.
- **Frontend image:** Build from `frontend/` using `frontend/Dockerfile`.

When the containers are on the same private container network, configure the frontend container with:

```text
BACKEND_URL=http://backend:8080
```

When the containers are hosted on separate services or hosts, set `BACKEND_URL` to the backend service's reachable HTTPS origin instead.

Set these backend environment variables in the backend service's secret/environment settings:

```text
DB_URL=jdbc:postgresql://<Supabase-session-pooler-host>:5432/postgres?sslmode=require
DB_USERNAME=postgres.<project-ref>
DB_PASSWORD=<database-password>
REDIS_URL=redis://<redis-host>:6379
APP_BASE_URL=https://<your-frontend-domain>
CORS_ALLOWED_ORIGIN=https://<your-frontend-domain>
```

**Important deployment notes:**

- `APP_BASE_URL` must be the public Nginx/frontend origin because generated short URLs should resolve through Nginx, which then proxies the short-code path to Spring Boot.
- Configure TLS/HTTPS at the public ingress or hosting provider.
- Do not expose the backend container port publicly unless there is a specific operational reason.
- Retain your existing Supabase database and credentials when updating the backend deployment. Do not create a new database just for this deployment.
- Keep all secrets in the hosting provider's environment settings, not in GitHub.

## Deploy on Render

Create two Docker web services from this repository.

- **Backend:** repository root. Set the database variables, `APP_BASE_URL` and `CORS_ALLOWED_ORIGIN`.
- **Frontend:** Root Directory `frontend`. Set `BACKEND_URL` to the backend URL (no trailing slash) and `PORT` to `8080`.

## Local development without Docker

### Backend

The backend defaults to in-memory H2 if `DB_URL` is not set.

In PowerShell:

```powershell
$env:APP_BASE_URL = "http://localhost:8080"
$env:CORS_ALLOWED_ORIGIN = "http://localhost:5173"

./mvnw.cmd spring-boot:run
```

### Frontend

Open a second terminal:

```powershell
cd frontend

Copy-Item .env.example .env

npm ci

npm run dev
```

The frontend example environment points Vite to `http://localhost:8080` for local development.

For the container build, `.env` is excluded and the API base remains relative so Nginx can proxy `/api` on the same origin.

## Known limitations

- No phishing or malware URL checks
- Hibernate updates the schema; there are no versioned migrations
- No monitoring

## Authors

**Mansi Wagh**

GitHub: [github.com/mansiWagh88](https://github.com/mansiWagh88)

**Jignesh Awasare**

GitHub: [github.com/jigneshrb21](https://github.com/jigneshrb21)
