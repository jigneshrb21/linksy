
# Linksy 🔗

A containerized URL-shortening application built with Java 25, Spring Boot, React, Nginx, and PostgreSQL. The backend uses Spring Data JPA/Hibernate and is designed to run with Supabase PostgreSQL. The frontend is a Vite/React single-page application served by an unprivileged Nginx container.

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
                             |
                             v
                   Supabase PostgreSQL
```

- **Frontend:** React 19 + Vite, responsive workspace, URL creation, custom aliases, expiry dates, link list, click totals, search, and status filters.
- **Edge/reverse proxy:** Nginx serves static assets, applies a per-IP request limit to link creation, and forwards API and short-code redirect requests to Spring Boot.
- **Backend:** Java 25, Spring Boot 4.1, Spring Data JPA, Hibernate, validation, and centralized exception handling.
- **Database:** Supabase PostgreSQL in deployment; H2 remains available for direct local backend development.
- **Containers:** Separate multi-stage Docker images for frontend and backend, connected through a private Docker network in Compose.

## API

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/shorten` | Creates a short link. Accepts `originalUrl`, optional `customAlias`, and optional `expiryDate`. |
| `GET` | `/api/urls` | Returns link records for the private workspace. Requires `X-Admin-Key`. |
| `GET` | `/api/health` | Lightweight container health endpoint. |
| `GET` | `/{shortCode}` | Redirects to the original URL (HTTP 302); expired links return HTTP 410. |

Example:

```bash
curl -X POST http://localhost:8080/api/shorten \
  -H "Content-Type: application/json" \
  -d '{"originalUrl":"https://example.com/a/long/path"}'
```

The dashboard endpoint is protected with a server-side `ADMIN_API_KEY`. The frontend asks for this workspace key and keeps it in `sessionStorage` for the current browser session; it is not compiled into the frontend bundle.

This is a lightweight single-owner access gate, not a multi-user identity system. A public multi-tenant SaaS would need proper user authentication, authorization, and per-user link ownership.

## Run with Docker Compose

1. Install Docker Desktop (Windows/macOS) or Docker Engine + Compose plugin (Linux).

2. Copy the example environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Edit `.env` and provide the Supabase PostgreSQL **session pooler** JDBC URL, username, password, and a long random `ADMIN_API_KEY`.

   In PowerShell, generate a 64-character value with:

   ```powershell
   [guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")
   ```

4. Set `APP_BASE_URL` to the public origin where Nginx is reachable. For local Compose, use:

   ```text
   APP_BASE_URL=http://localhost:8080
   ```

5. Build and start both containers:

   ```bash
   docker compose up --build -d
   ```

6. Open `http://localhost:8080`. Enter the `ADMIN_API_KEY` value to unlock the dashboard.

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
ADMIN_API_KEY=<long-random-secret>
APP_BASE_URL=https://<your-frontend-domain>
```

**Important deployment notes:**

- `APP_BASE_URL` must be the public Nginx/frontend origin because generated short URLs should resolve through Nginx, which then proxies the short-code path to Spring Boot.
- Configure TLS/HTTPS at the public ingress or hosting provider.
- Do not expose the backend container port publicly unless there is a specific operational reason.
- Retain your existing Supabase database and credentials when updating the backend deployment. Do not create a new database just for this deployment.
- Keep all secrets in the hosting provider's environment settings, not in GitHub.

## Local development without Docker

### Backend

The backend defaults to in-memory H2 if `DB_URL` is not set.

In PowerShell:

```powershell
$env:ADMIN_API_KEY = "your-local-workspace-key"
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

## Production notes

- Keep `.env` and all provider secrets out of Git. `.env.example` contains placeholders only.
- Use HTTPS at the public ingress and use a strong, unique `ADMIN_API_KEY`.
- The admin key is a simple shared-key gate. Do not treat it as a replacement for full user accounts, per-user authorization, or audit logging.
- Public URL shortening remains available to callers. Nginx applies a basic per-IP limit of 30 creation requests per minute with a small burst allowance; add abuse detection, bot protection, and monitoring before operating this as a public high-volume service.
- Redis caching on the redirect path (`shortCode → originalUrl`) can reduce database load on frequent reads.
- Database schema changes should eventually move from `spring.jpa.hibernate.ddl-auto=update` to versioned Flyway/Liquibase migrations.
- Monitor provider limits, container memory, database connection limits, and logs. Free hosting tiers and their limits can change.
- Custom expiry dates and alias support are implemented in the application.

## Future improvements

- Redis caching for frequently accessed short links.
- Proper user authentication and multi-user workspace support.
- Analytics dashboard with geographic and traffic insights.
- Improved abuse detection and bot protection.
- Automated database migrations and integration testing.
- Monitoring, structured logging, and application metrics.

## Author

**Jignesh Awasare**

GitHub: [github.com/jigneshrb21](https://github.com/jigneshrb21)
