# Incident Response (OPS-04)

## Who

| Role | Person | Contact |
|---|---|---|
| Incident lead (on call) | ____ | ____ |
| Backup | ____ | ____ |
| Information Officer (POPIA) | ____ | ____ |

## Detection

- **Uptime monitor:** checks `GET /api/health` and the home page every minute. It alerts after 2 failures. `/api/health` returns 503 if Postgres or Redis is down.
- **Sentry:** new errors and spikes are reported from the backend (`SENTRY_DSN`) and the frontend (`VITE_SENTRY_DSN`).
- **Customer reports:** come in through `/contact` and `/feature-requests`.

## Severity

| Level | Example | Response |
|---|---|---|
| SEV1 | Site down, data breach, payments taken without activating plans | Start at once; update customers within 1 hour |
| SEV2 | A main feature broken (calculator, certificates, sign-in for some users) | Start within 2 hours |
| SEV3 | A minor bug with a workaround | Next working day |

## Steps

1. **Acknowledge** the alert and note the time in an incident log (a shared doc is fine).
2. **Stabilise.** Roll back to the previous image with `docker compose up -d` using the previous tag, or redeploy the last good version in CapRover. Check every request with its `X-Request-Id` in the logs and in Sentry.
3. **If data may be exposed**, do these straight away:
   - Rotate secrets: `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` (this signs every user out), `PAYSTACK_SECRET_KEY`, the database and Redis passwords, and API keys (`UPDATE api_keys SET revoked_at = NOW()` for any affected organisation).
   - Preserve the logs. Do not delete anything.
4. **Restore data if needed** from the latest backup (`scripts/backup-db.sh` has the restore steps). Test the restore in a scratch database first.
5. **Notify.** Under POPIA s22 you must notify the **Information Regulator** and **affected people** "as soon as reasonably possible" after a breach involving personal information. Under GDPR you must notify the supervisory authority within **72 hours** if EU residents are affected.
6. **Write a post-mortem within 5 working days.** Cover the timeline, the root cause, what went well and what didn't, and follow-up tasks. Add the tasks to the production plan.

## Payment-specific checks

- Look for transactions with `status = 'amount_mismatch'` and investigate them before granting access.
- Check `webhook_events` where `error_message IS NOT NULL`, then replay or verify those transactions by hand.
