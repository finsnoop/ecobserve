# EcobServe

EcobServe is an event sustainability platform. Organisers use it to:

- **Estimate** an event's footprint at bid stage.
- **Plan** it, with targets per category.
- **Measure** it with real data from attendees (an anonymous travel survey) and suppliers (secure data-request links).
- **Report** it as a GHG Protocol, VSME and ISO 20121 reporting pack, with every emission factor traceable to its source.

The product is built for South African and African events first: country grid factors, ZAR pricing, Paystack payments and SA tax incentives.

- Methodology: [CALCULATOR_METHODOLOGY.md](CALCULATOR_METHODOLOGY.md) (public summary at `/methodology`)
- Production readiness plan and status: [production/PRODUCTION_GAP_CLOSURE_PLAN.md](production/PRODUCTION_GAP_CLOSURE_PLAN.md)

## Structure

| Path | What |
|---|---|
| `src/` | React + Vite frontend |
| `backend/src/` | Express + PostgreSQL API |
| `backend/src/shared/` | Code used by **both** apps: calculation engines (`footprint.ts` quick estimate, `footprint-v2.ts` detailed), the versioned emission factor library (`factors.ts`), and the certificate PDF layout. The frontend imports it as `@shared/...` |
| `backend/src/migrations/` | SQL migrations. They run in filename order, once each (see `backend/scripts/MIGRATIONS.md`) |
| `backend/tests/` | Unit tests, plus integration tests in `tests/integration` that need Postgres and Redis |
| `production/` | Production plan, data retention, incident response, offset design |
| `docs/archive/` | Older implementation notes |

## Run locally

Requirements: Node 20, PostgreSQL 16, Redis 7.

```bash
# Backend
cd backend
cp .env.example .env          # set DB_*, REDIS_*, JWT_* (and PAYSTACK_* for payments)
npm ci
npm run migrate:dev           # apply all migrations
npm run dev                   # http://localhost:8035/api

# Frontend (from the repo root, in another terminal)
npm ci --legacy-peer-deps
npm run dev                   # http://localhost:8080
```

## Tests and checks

```bash
cd backend
npm test                      # unit tests (calculators, payments, config, tax, offsets)
INTEGRATION=1 RATE_LIMIT_AUTH_MAX=1000 npm run test:integration   # needs a migrated test DB + Redis
npx tsc --noEmit

cd ..
npm run lint
npx tsc -p tsconfig.app.json --noEmit
npm run build
```

CI (`.github/workflows/ci.yml`) runs all of these on every pull request, against Postgres and Redis service containers.

## Deploy (Docker Compose)

```bash
cp .env.docker .env            # fill in DB_PASSWORD, REDIS_PASSWORD, JWT_* (openssl rand -base64 48)
docker compose up -d --build
```

- Compose refuses to start without the required secrets.
- The backend refuses to start in production with weak or placeholder secrets.
- Postgres and Redis are not published to the host.
- The backend runs as a non-root user, and `/api/health` reports database and Redis status.

Optional environment:

- `SENTRY_DSN` / `VITE_SENTRY_DSN`: error monitoring
- `AI_MONTHLY_REQUEST_LIMIT`: per-organisation AI cap, default 500
- `OFFSET_PURCHASES_ENABLED`: keep `false` until the offset design in `production/OFFSET_FLOW_DESIGN.md` is built

Backups: schedule `backend/scripts/backup-db.sh` daily (instructions are inside the script).
