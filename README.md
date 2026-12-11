# JobMatch AI

Upload your CV once. JobMatch pulls **live openings from real job boards**, scores each one against your CV with a **transparent, reproducible score**, and marks up the ad so you can see the skills you have and the ones you're missing. Then it helps you act: cover letters, CV edits for that job, interview prep, and a tracker for every application.

## Features

- **Real jobs, real apply links.** Postings come from Remotive, Arbeitnow, Adzuna and JSearch. Nothing is generated or invented.
- **Explainable match score (0–100).** Computed in code, not guessed by an LLM. The same CV and job always give the same score.
  - Skills coverage: 50%
  - Wording similarity (TF-IDF): 25%
  - Job title fit: 15%
  - Years of experience: 10%
- **Highlighted job ads.** Skills you have are highlighted. Missing ones are underlined in red.
- **AI tools per job** (Groq LLM, generated on demand and cached):
  - fit summary (strengths, gaps, tips)
  - cover letter with tone and length options, revisions and version history
  - CV edits for that job
  - interview questions with answer tips
  - job-title suggestions from your CV
- **Application tracker.** A Kanban board (saved → applied → interview → offer/rejected) with notes, follow-up reminders and response-rate stats.
- **Accounts and privacy.**
  - email and password accounts with JWT authentication
  - delete a CV at any time
  - download all your data
  - delete your account and everything in it
- **Live progress.** Searches run in the background and stream progress over WebSocket. Results are saved, so a refresh never loses them.
- **Installable PWA.** Works on Android and desktop, with an offline app shell.
- **Production basics:**
  - Postgres support with Alembic migrations
  - rate limiting
  - upload validation (type, size, content)
  - prompt-injection guards
  - Docker image and CI

## Architecture

```
┌──────────────────────────── one Docker image ─────────────────────────────┐
│  React 19 + Vite + Tailwind 4 (PWA)                                        │
│    Search ─ Results (score breakdown, highlighted ad, AI tools) ─ Tracker  │
│                     │ REST + WebSocket (JWT)                                │
│  FastAPI                                                                   │
│    /api/auth  /api/resumes  /api/searches  /api/matches  /api/applications │
│    /ws/searches/{id}   ← live progress                                     │
│      │                                                                     │
│      ├─ job_sources: Remotive · Arbeitnow · Adzuna · JSearch (concurrent)  │
│      ├─ matching:   skill dictionary + TF-IDF + title + experience         │
│      └─ ai/llm:     Groq (OpenAI-compatible), JSON-validated output         │
│  SQLAlchemy + Alembic → SQLite (dev) / Postgres (prod)                     │
└────────────────────────────────────────────────────────────────────────────┘
```

## Run locally

Requirements: Python 3.11+ and Node 20+.

```bash
git clone https://github.com/Waqar-743/JobMatch-AI.git
cd JobMatch-AI

# Backend
python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env        # add GROQ_API_KEY (and optionally Adzuna keys)
python server.py            # http://localhost:8000, API docs at /docs

# Frontend (second terminal)
cd frontend
npm install
npm run dev                 # http://localhost:3000, proxies /api and /ws to :8000
```

The database is created and migrated automatically on first start.

## Configuration

All settings come from environment variables (see `.env.example`).

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./jobmatch.db` | Use a Postgres URL in production |
| `SECRET_KEY` | dev value | **Required in production**; signs login tokens |
| `GROQ_API_KEY` | none | Enables AI writing features |
| `GROQ_MODEL_NAME` | `llama-3.3-70b-versatile` | Any Groq chat model |
| `LLM_BASE_URL` | Groq | Any OpenAI-compatible API |
| `ADZUNA_APP_ID` / `ADZUNA_APP_KEY` / `ADZUNA_COUNTRY` | none / none / `us` | Local jobs in ~19 countries |
| `JSEARCH_API_KEY` | none | Optional extra coverage via RapidAPI |
| `CORS_ORIGINS` | localhost:3000 | Comma-separated frontend origins |
| `MAX_UPLOAD_MB` | `5` | CV upload limit |

## Tests

```bash
pytest -q                                  # backend: API, scoring, job sources, LLM handling
cd frontend && npx tsc --noEmit && npm run build
```

CI runs both on every push (`.github/workflows/ci.yml`).

## Deploy

See **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**. The short version: one Docker service on Heroku (covered by the GitHub Student Pack credit), with Neon Postgres (free) and a free `.me` domain.

## Project structure

```
app/
  main.py            app setup, routers, serves the built frontend
  config.py          settings from env
  models.py          SQLAlchemy models
  routers/           auth, resumes, searches (+WebSocket), matches (AI), applications, account
  services/
    job_sources.py   job-board API clients
    skills.py        skill dictionary with aliases
    matching.py      deterministic scoring
    pipeline.py      background search pipeline
    llm.py, ai.py    LLM client and AI writing features
migrations/          Alembic migrations
frontend/            React app (pages/, components/, lib/)
tests/               pytest suite
```

## License

MIT

---

Made with ❤️
