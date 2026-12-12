# EcobServe

EcobServe is an event sustainability platform. Organisers use it to:

- **Estimate** an event's footprint at bid stage.
- **Plan** it, with targets per category.
- **Measure** it with real data from attendees (an anonymous travel survey) and suppliers (secure data-request links).
- **Report** it as a GHG Protocol, VSME and ISO 20121 reporting pack (Excel) or a client-ready PDF, with every emission factor traceable to its source.
- **Win work** with a bid pack (PDF) built from an estimate or plan with targets, and share read-only results with clients.

Also included:

- An ISO 20121:2024 workspace.
- Eventbrite travel import.
- OpenID Connect single sign-on.
- Enterprise API keys.
- Registry-retired carbon credits, reported as a contribution.
- A live venue screen.
- Anonymised platform benchmarks.

The product is built for South African and African events first: country grid factors, ZAR pricing, Paystack payments and SA tax incentives.

- Methodology: [CALCULATOR_METHODOLOGY.md](CALCULATOR_METHODOLOGY.md) (public summary at `/methodology`)
- Production readiness plan and status: [production/PRODUCTION_GAP_CLOSURE_PLAN.md](production/PRODUCTION_GAP_CLOSURE_PLAN.md)

## Structure

| Path | What |
|---|---|
| `src/` | React + Vite frontend |
| `backend/src/` | Express + PostgreSQL API |
| `backend/src/shared/` | Code used by **both** apps: the calculation engine (`footprint-v2.ts`), reduction levers and format comparison (`scenarios.ts`), the versioned emission factor library (`factors.ts`), and the certificate PDF layout. The frontend imports it as `@shared/...` |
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

# End-to-end (Playwright; needs a migrated test DB + Redis)
npx playwright install chromium
E2E_DB_HOST=127.0.0.1 E2E_DB_PORT=5432 E2E_DB_NAME=ecobserve_test E2E_DB_USER=postgres \
E2E_DB_PASSWORD=... E2E_REDIS_PORT=6379 E2E_REDIS_PASSWORD=... npm run test:e2e

# No unsupported public claims
./scripts/check-claims.sh
```

CI (`.github/workflows/ci.yml`) runs four jobs on every pull request:

- **frontend:** lint, type-check, build, claims check, audit.
- **backend:** type-check, unit and integration tests on Postgres/Redis, migrations, audit.
- **e2e:** Playwright tests.
- **docker:** image builds, `nginx -t` and a container smoke test.

Dependabot opens weekly dependency updates.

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
- `OFFSET_PURCHASES_ENABLED`: the credit flow is built; keep `false` until an offset supplier is contracted (see `production/OFFSET_FLOW_DESIGN.md`)
- `SSO_ENCRYPTION_KEY`: required to configure single sign-on (`openssl rand -base64 32`)
- `CONTACT_INBOX`: where Contact form messages are emailed (default support@ecobserve.com)
- `PUBLIC_STATS_MIN_EVENTS` (default 25) and `BENCHMARK_MIN_SAMPLE` (default 10): thresholds before platform figures and medians are shown

Backups: schedule `backend/scripts/backup-db.sh` daily (instructions are inside the script).
