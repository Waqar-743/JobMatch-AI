# Deploying JobMatch AI

JobMatch AI ships as **one Docker image**. The image builds the React frontend and serves it from the FastAPI backend, so you run a single web service plus a Postgres database. There is no CORS to configure and nothing to keep in sync.

## Recommended setup

| Piece | Where | Cost |
|---|---|---|
| App (API + frontend) | **Heroku Basic dyno**, container stack | ~$7/month, covered by the GitHub Student Pack Heroku credit ($13/month for 24 months) |
| Database | **Neon** Postgres, free plan | $0 (or Heroku Postgres Essential-0, ~$5/month, still inside the credit) |
| Domain | **Namecheap `.me`** from the Student Pack | Free for the first year |
| LLM | **Groq** API key | Free tier |

Why this setup:
- The Basic dyno never sleeps, supports WebSockets and has 512 MB RAM. That is plenty now that CrewAI is gone.
- Searches run as background tasks and stream their progress, so Heroku's 30-second request timeout never applies.
- The Student Pack credit covers the dyno plus a database for two years.

> Check the current Student Pack offers at https://education.github.com/pack before you start. The Heroku offer needs a verified account (card on file) and you must be 18+.

### Alternatives

| Option | When to choose it | Notes |
|---|---|---|
| **Azure for Students** ($100 credit, no card) | You can't add a card | Use *App Service* (Linux, B1) with this Docker image. Enable WebSockets in Configuration. The credit lasts roughly 6–7 months on B1. |
| **Fly.io** | You want the cheapest always-on option | `fly.toml` is included. A shared 512 MB machine costs a few dollars a month. |
| **Render free** | Demo only | Sleeps after 15 minutes idle, with a 30–60 s cold start. |
| **Vercel** (frontend) + any backend | You want the frontend on a CDN | See "Hosting the frontend separately" below. |

## 1. Create the database (Neon)

1. Sign up at https://neon.tech and create a project.
2. Copy the connection string, e.g. `postgresql://user:pass@ep-xxx.region.aws.neon.tech/neondb?sslmode=require`.

Migrations run automatically when the app starts. You don't need to create tables yourself.

## 2. Get API keys

| Variable | Required | Where |
|---|---|---|
| `SECRET_KEY` | Yes | `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `GROQ_API_KEY` | For AI writing features | https://console.groq.com/keys |
| `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` | Recommended | https://developer.adzuna.com/ (free). Set `ADZUNA_COUNTRY` (`us`, `gb`, `in`, …) |
| `JSEARCH_API_KEY` | Optional | RapidAPI JSearch. Broadest coverage, small free quota |

Remotive and Arbeitnow need no key and are always on. With only those two, you mostly get remote jobs and jobs in Europe. Adding Adzuna gives you local jobs in about 19 countries.

## 3. Deploy to Heroku

```bash
heroku login
heroku create jobmatch-ai-<yourname>
heroku stack:set container

heroku config:set \
  ENVIRONMENT=production \
  SECRET_KEY=<random-string> \
  DATABASE_URL=<neon-connection-string> \
  GROQ_API_KEY=<key> \
  ADZUNA_APP_ID=<id> ADZUNA_APP_KEY=<key> ADZUNA_COUNTRY=us \
  CORS_ORIGINS=https://jobmatch-ai-<yourname>.herokuapp.com

heroku ps:type web=basic
git push heroku <your-branch>:main
heroku open
```

Health check: `https://<app>.herokuapp.com/api/health` should return `{"status":"ok"}`. API docs: `/docs`.

If you use Heroku Postgres instead of Neon (`heroku addons:create heroku-postgresql:essential-0`), `DATABASE_URL` is set for you. The `postgres://` scheme is handled automatically.

## 4. Custom domain (optional)

```bash
heroku domains:add www.yourname.me
```

Point a `CNAME` for `www` at the DNS target Heroku prints, either at Namecheap or at Cloudflare DNS. Then add the domain to `CORS_ORIGINS`.

## Deploy to Fly.io instead

```bash
fly launch --no-deploy          # keep the included fly.toml; pick a unique app name
fly secrets set SECRET_KEY=... DATABASE_URL=... GROQ_API_KEY=... ADZUNA_APP_ID=... ADZUNA_APP_KEY=...
fly deploy
```

## Hosting the frontend separately (Vercel)

1. Import the repo in Vercel and set **Root Directory** to `frontend`.
2. Add the environment variable `VITE_API_URL=https://<your-backend-host>`.
3. On the backend, add the Vercel URL to `CORS_ORIGINS` (comma-separated).

`frontend/vercel.json` already routes all app URLs to the single-page app.

## Operating notes

- **Run one instance.** Live search progress and rate limits are kept in process memory. Scale the dyno up, not out. If you ever need several instances, move these to Redis.
- **Restarts:** searches that were running during a restart are marked as failed with a clear message, and users can re-run them.
- **Logs:** `heroku logs --tail`. CV text is never logged.
- **When the credit ends:** the same setup costs about $7/month on Heroku, or about $3–5/month on Fly.io with Neon free.

## Android app later

The web app is already an installable PWA: open it in Chrome on Android and choose *Install app*. If you later want a Play Store listing, wrap the same build with **Capacitor** (`npx cap add android`), or publish it as a Trusted Web Activity with PWABuilder. No rewrite is needed.
