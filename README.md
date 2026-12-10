# Resume Alchemist

Resume Alchemist compares a resume with a supplied job description and presents a conservative, evidence-backed preview. Scores are **JD match estimates**, not ATS measurements or hiring predictions. A public synthetic demo uses fictional content and does not call Gemini or require a visitor API key.

## Local development

Use Node.js 20.9 or newer for frontend development (the frontend container uses Node 22).

1. Install Docker Desktop and copy `.env.example` to `.env`.
2. Configure Clerk's `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_JWKS_URL`, and `CLERK_ISSUER` for authenticated app routes. Live analysis also requires a server-side `GEMINI_API_KEY`; do not put that value in a `NEXT_PUBLIC_*` variable.
3. Run `docker compose up --build`. The API container runs `alembic upgrade head` before starting FastAPI. The worker starts after the API health check; PostgreSQL and Redis have health checks.
4. Open `http://localhost:3000`. The synthetic demo is available at `/demo`; sign-in is required for uploading, analyzing, and managing saved resumes.
5. To populate optional ChromaDB market context once, run `docker compose exec worker python rag/seed_data.py`. The worker mounts a persistent local Chroma volume.

Uploads accept PDF, DOCX, or pasted text, up to 5 MiB. The source file is parsed in memory rather than saved to temporary disk. Extracted text and derived analysis are stored in PostgreSQL until the owner deletes the resume; deletion also removes analyses and tasks derived from it. Live processing sends extracted resume content and the supplied job description to Gemini, so configure retention and provider use accordingly.

## Environment

See `.env.example`. Key variables:

| Variable | Used by | Purpose |
|---|---|---|
| `DATABASE_URL` | API and worker | PostgreSQL URL using `postgresql+asyncpg://` |
| `REDIS_URL` | API and worker | Celery broker/result backend |
| `GEMINI_API_KEY` | worker | Server-side key for live Gemini analysis; optional for the synthetic demo |
| `CLERK_JWKS_URL`, `CLERK_ISSUER` | API | Verify Clerk session JWT signatures and issuer |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | frontend | Clerk sign-in and identity |
| `CLERK_SECRET_KEY` | frontend server | Clerk middleware verification |
| `NEXT_PUBLIC_API_URL` | frontend build | Public API origin; set to the deployed API origin outside local development |
| `DEMO_MODE` | API | When `true`, only health and synthetic demo routes are mounted; no database, Redis, Clerk, or Gemini needed |
| `NEXT_PUBLIC_DEMO_MODE` | frontend build | When `true`, redirects private app routes to `/demo` |
| `CORS_ORIGINS` | API | Comma-separated allowed browser origins |

## Demo-only deployment (Render + Vercel)

This deployment serves the fictional `/demo` page and `/api/demo` API only. It does not enable uploads, private API routes, Clerk, Gemini, PostgreSQL, Redis, or a worker.

**Render API Web Service**

| Setting | Value |
|---|---|
| Runtime | Docker |
| Root Directory | `backend` |
| Dockerfile Path | `./Dockerfile` (repository path: `backend/Dockerfile`) |
| Health Check Path | `/health` |
| Environment | `DEMO_MODE=true`; `CORS_ORIGINS=https://<your-vercel-domain>` |
| Leave unset on Render and Vercel | `DATABASE_URL`, `REDIS_URL`, `GEMINI_API_KEY`, `CLERK_JWKS_URL`, `CLERK_ISSUER`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` |

Render supplies `PORT`; the Docker command binds Uvicorn to `0.0.0.0:$PORT` and skips migrations in demo mode.

**Vercel frontend**

| Setting | Value |
|---|---|
| Framework Preset | Next.js |
| Root Directory | `frontend` |
| `NEXT_PUBLIC_API_URL` | `https://<your-render-service>.onrender.com` |
| `NEXT_PUBLIC_DEMO_MODE` | `true` |

Set these variables for Production (and Preview only if you intend to publish preview demos). Use the Vercel domain in Render's `CORS_ORIGINS`; add any custom domain origins there as a comma-separated list. `NEXT_PUBLIC_API_URL` is consumed by the existing demo page through `apiFetch`. Keep all credentials out of Git; this demo deployment needs no secrets. Do not configure production analysis until Clerk, database, Redis, Gemini, and worker services are deliberately provisioned.

The backend Dockerfile installs the Linux native libraries required by WeasyPrint for the private export path. The public sample PDF uses ReportLab and does not depend on those libraries.

Run frontend checks from `frontend/` with `npm ci`, `npm run lint`, `npm run typecheck`, and `npm run build`. Run backend tests from the repository root with `python -m unittest discover -s backend/tests`.
