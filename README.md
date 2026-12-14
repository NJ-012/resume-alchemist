# Resume Alchemist

Resume Alchemist accepts PDF, DOCX, or pasted resume text, compares it with a job description, and produces an evidence-checked rewrite preview. JD scores are exact-token estimates, not ATS measurements or hiring predictions. The public `/demo` uses fictional content; the private workflow requires an account, and AI analysis requires a server-side Gemini key.

## Local development

1. Copy `.env.example` to `.env` for Docker Compose. Set `APP_SECRET_KEY` to a unique random value; never commit `.env`. For direct frontend development, put `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_DEMO_MODE` in `frontend/.env.local`.
2. From `backend/`, run `python -m pip install -r requirements.txt` and `alembic upgrade head`.
3. From `frontend/`, run `npm ci`.
4. From the repository root, run `docker compose up --build`, or run the API with `uvicorn main:app --host 0.0.0.0 --port 8000` from `backend/` and the frontend with `npm run dev` from `frontend/`.
5. Open `http://localhost:3000`. `/demo` and live Lab scoring work without Gemini. Register an account to upload, save analyses, manage tasks, and export a resume. Set `GEMINI_API_KEY` for AI analysis.

The database stores resume text and analysis results locally in SQLite. Uploads are parsed in memory; original files are not retained. Resume text and job descriptions are sent to Gemini only when the user starts AI analysis. Account passwords are stored as salted PBKDF2 hashes. Sessions expire after 12 hours. Deleting a resume also removes its associated analyses and tasks.

## Production deployment: keep the current Vercel URL

Use one Render Docker Web Service for the API, a persistent Render disk for SQLite, and the existing Vercel project for the frontend. The service is intentionally single-instance: SQLite and in-process background jobs do not support multiple API replicas. There is no PostgreSQL, Redis, Celery worker, Clerk account, or ChromaDB service to configure.

### Render API Web Service

| Render setting | Value |
|---|---|
| Runtime | Docker |
| Root Directory | `backend` |
| Dockerfile Path | `./Dockerfile` (repository path `backend/Dockerfile`) |
| Health Check Path | `/health` |
| Disk mount path | `/var/data` (required; retain the database across deploys) |
| Instance count | 1 |

Set these Render environment variables:

| Name | Value |
|---|---|
| `DATABASE_URL` | `sqlite+aiosqlite:////var/data/resume_alchemist.db` |
| `APP_SECRET_KEY` | A private random secret generated for this deployment |
| `GEMINI_API_KEY` | A server-side Google AI Studio API key; required only for AI analysis |
| `GEMINI_MODEL` | `gemini-3.8-flash` (optional; this is the application default) |
| `CORS_ORIGINS` | `https://resume-alchemist-gules.vercel.app` |
| `DEMO_MODE` | `false` |

Render provides `PORT`; do not set it manually. The Docker entrypoint applies Alembic migrations and binds Uvicorn to `0.0.0.0:$PORT`. If `GEMINI_API_KEY` is unset, the API still starts and accounts, uploads, deterministic matching, history, tasks, market samples, and PDF export remain available; analysis requests return a clear 503 instead of fabricated output.

### Vercel frontend

Keep the existing project and domain `https://resume-alchemist-gules.vercel.app/`. Set the Vercel **Root Directory** to `frontend` and configure:

| Name | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | `https://resume-alchemist-api.onrender.com` |
| `NEXT_PUBLIC_DEMO_MODE` | `false` |

Set the variables for Production, and for Preview only if you intend preview deployments to use the production API. `CORS_ORIGINS` is configured on Render (not Vercel); add any Vercel preview/custom-domain origins there as a comma-separated list. `NEXT_PUBLIC_API_URL` must be set at build time because it is compiled into the Next.js frontend.

Do not set or expose `APP_SECRET_KEY` or `GEMINI_API_KEY` on Vercel. No Clerk, PostgreSQL, Redis, or worker credentials are used.

### Operational notes

- The public `/demo` and `/api/demo` remain available in full-app mode. `DEMO_MODE=true` is an optional API-only demo setting that disables private API routes.
- Market Pulse values are explicitly labeled illustrative samples, not current hiring statistics or salary data.
- Analysis jobs run as FastAPI background tasks in the API process. On startup, interrupted queued/running jobs are marked as errors and can be retried from their result page. If sustained job volume or multi-instance scaling is needed, move jobs to a durable managed queue before scaling.
- Keep the Render disk persistent and back it up. Do not use an ephemeral filesystem for resume data.

## Checks

Run frontend checks from `frontend/`: `npm run lint`, `npm run typecheck`, `npm run build`, and `npm audit`.

Run backend tests from the repository root: `python -m unittest discover -s backend/tests`. Apply schema migrations from `backend/` with `alembic upgrade head`.
