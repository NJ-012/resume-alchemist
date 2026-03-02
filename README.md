# Resume Alchemist

The Resume Alchemist is an advanced full-stack AI platform built to transmute user resumes directly into tailored gold. It leverages a three-agent Anthropic pipeline to extract, matchmaking-score, and creatively alter your resume based on given target Job Descriptions, maximizing ATS system compatibility.

## 🛠 Project Components
- **Frontend** - Next.js 14 App Router (React, Tailwind CSS, Framer Motion, @react-three/drei).
- **Backend** - Python FastAPI, Pydantic validations, async pipelines.
- **Async Execution** - Celery paired with Redis to prevent connection blocking on LLM streams.
- **RAG Subsystem** - ChromaDB indexing to map Market Pulses for trending skills per industry.
- **Database** - PostgreSQL (managed via Alembic asyncpg drivers).

## 🚀 Environment Variables

You need an `.env` file containing the following tokens at the absolute minimum in root (or configure these in your Docker/hosting environment):
```env
# BACKEND
GEMINI_API_KEY=your_gemini_api_key_here
DATABASE_URL=postgresql+asyncpg://user:password@postgres:5432/resumealchemist
REDIS_URL=redis://redis:6379

# FRONTEND CLERK AUTH
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_API_URL=http://localhost:8000
```

## 🏗 Local Setup via Docker Compose

Run the entire pipeline in local containers isolated from system host networks via:
```bash
docker-compose up -d --build
```
This will mount:
- `http://localhost:3000` (Frontend Node Next.js Interface)
- `http://localhost:8000` (Backend FastAPI REST Docs)
- `PostgreSQL` at `5432`
- `Redis` at `6379`
- Isolated `worker` executing the long-running analysis workflows.

## 🚢 Deployment

### Frontend (Vercel)
1. Fork repo to Github
2. Create New Project in Vercel mapping root to `/frontend`
3. Setup Environment Variables
4. Deploy the existing `vercel.json` config!

### Backend (Render / Railway)
1. Deploy from the `/backend` folder.
2. The `Dockerfile` natively builds WeasyPrint C-Libraries and configures `uvicorn`.
3. Setup your explicit Environment Variables.
4. Scale up the `worker` Procfile component parallel to your HTTP Web dynos for background processing.
