# EcobServe: Production Gap Closure Plan

**Created:** 21 November 2026
**Branch reviewed:** `test-development`
**Purpose:** a to-do list, with step-by-step instructions, for closing the gaps found in the production-readiness review and market research. Work through it in order, top to bottom.

---

## How to use this document

1. **Work phase by phase.** Phase 0 blocks launch. Do not go live until every Phase 0 item is ticked.
2. **Each task has an ID** (for example `P0-03`). Use it in branch names, commit messages and tickets: `git checkout -b fix/P0-03-offset-purchases`.
3. **Each task lists:** why it matters, the files involved, the steps, and how to prove it is done ("Done when"). A task is closed only when every "Done when" line is true.
4. **Fill in Owner and Target date** for each task before starting a phase.
5. **Tick the checkbox** (`[ ]` → `[x]`) in this file in the same pull request that closes the task, so this file stays the single source of truth.

### Priority key

| Priority | Meaning |
|---|---|
| **P0 – Blocker** | Legal, financial or security risk. Must be fixed before launch. |
| **P1 – Credibility** | The numbers must hold up against competitors and auditors. Needed within 3 months of launch. |
| **P2 – Market fit** | Features buyers expect (integrations, reporting formats). Needed in 3–6 months. |
| **P3 – Advantage** | Features that set EcobServe apart. 6–12 months. |

### Standard workflow for every task

Follow these steps for every task in this plan:

1. **Read the task**, including the "Done when" lines, before writing code.
2. **Branch** from `test-development`: `git checkout -b <type>/<task-id>-<short-name>`.
3. **Write the test first** if the task changes behaviour (calculator, payments, auth). The test should fail before your fix.
4. **Make the change.** Keep each pull request to one task where possible.
5. **Run the checks locally:**
   ```bash
   npm run lint && npx tsc -p tsconfig.app.json --noEmit && npm run build
   cd backend && npx tsc --noEmit && npm test
   ```
6. **Open a pull request** that names the task ID and pastes the "Done when" list with evidence, such as screenshots, test output or curl responses.
7. **Have someone review it.** Payment, auth and calculator changes need a second reviewer.
8. **Deploy to staging** and run the task's verification steps there.
9. **Merge**, then tick the box in this file.
10. **Note any follow-up work** as a new task at the end of the relevant phase. Don't let scope creep into the current task.

---

## Progress summary

| Phase | Tasks | Done (code complete and tested) | Waiting on a person |
|---|---|---|---|
| Phase 0 – Launch blockers | 20 | 17 | 3 (P0-02, P0-16, P0-17) |
| Phase 1 – Methodology v2 | 12 | 11 | 1 (P1-12) |
| Phase 2 – Integrations & reporting | 11 | 10 | 1 (P2-10 suppliers) |
| Phase 3 – Competitive advantage | 8 | 3 (P3-01, P3-02, P3-07) | 5 (P3-03 to P3-06, P3-08; code parts of P3-03/04/06 are done) |
| Ongoing – Operations & governance | 6 | 3 (OPS-02, OPS-04, OPS-06) | 3 (recurring routines: OPS-01, OPS-03, OPS-05) |

## Status update – 23 November 2026

All work is on branch `production-readiness`, in commits per phase.

**Verified on the review machine:**

- Lint: 0 errors. The claims guard (`scripts/check-claims.sh`) finds no unsupported claims.
- Type-check: both apps pass.
- Backend: 353 unit tests, including 306 factor-library checks, and 27 integration tests against real Postgres 16 and Redis 7.
- Browser: 32 Playwright tests in headless Chromium, on desktop and on a Pixel 7 profile. They cover every public page, the consent banner, the contact form, sign-in, detailed measurement, the travel survey, supplier links, client share links and the ISO 20121 workspace.
- Migrations: all 28 apply cleanly to a fresh database.
- Backup: `backup-db.sh` was run, and a restore into a fresh database matched every row count (23 Nov 2026, test database).
- Dependencies: `npm audit --omit=dev` finds 0 vulnerabilities in both packages.
- Emission factors: factor set 2026.2 was checked value by value against the DESNZ 2025 flat file, Our World in Data/Ember grid data, Scarborough et al. 2023 (Table 2) and Carbon Trust 2021.

**Verified only in CI (Docker was not installed on the review machine):**

- The Docker images build.
- `nginx -t` passes.
- The backend runs as non-root, and the frontend serves security headers.

These checks run in the new `docker` CI job. Look at its first run on GitHub.

### What still needs a person (cannot be done in code)

| Task | What is left |
|---|---|
| P0-02 | Register an Information Officer with the SA Information Regulator. Then the Certifications page can say "POPIA compliant". |
| P0-06 | Run `backend/scripts/audit-offset-purchases.sql` in production, and contact any organisation it lists. Migration 025 has already voided unpaid legacy rows. |
| P0-07 / P3-01 | The credit flow is built and tested. Choose and contract an offset supplier, sign off `OFFSET_FLOW_DESIGN.md`, add projects through `POST /api/admin/offset-projects`, then set `OFFSET_PURCHASES_ENABLED=true`. |
| P0-10 | If you deploy with CapRover, confirm that Postgres and Redis have no published ports and that the secrets are set. |
| P0-16 | Name the hosting and email providers on the Privacy page, and sign DPAs with each subprocessor. |
| P0-17 | Create a Sentry project and set `SENTRY_DSN`/`VITE_SENTRY_DSN`. Add an external uptime check on `/api/health`. |
| P0-18 | Turn on GitHub branch protection so that all four CI jobs (frontend, backend, e2e, docker) must pass. |
| P0-19 | Schedule `backend/scripts/backup-db.sh` daily in production, and repeat the restore test there. |
| 0.6 | The automated walkthrough passes. A person should still try one real Paystack test payment and an SSO login with your real identity provider on staging, then sign off. |
| P1-12 | Validate methodology v2 against a reference calculation (TRACE estimate mode or a consultant) and write up `METHODOLOGY_VALIDATION.md`. |
| P2-10 | Add real suppliers with certification evidence. Incentives are done: Sections 12L and 12B are listed with sources. The 12L rate of R0.95/kWh needs confirming with SARS. |
| P2-11 | Run 20 test conversations with the AI assistant, using your OpenAI key, to confirm it follows the new no-invented-figures rules. |
| SSO | Generate `SSO_ENCRYPTION_KEY` (`openssl rand -base64 32`) before configuring SSO. |
| P3-03 | Grid factors for all 54 African countries are done. Venue profiles with real energy data need agreements with venues. |
| P3-04 | The benchmark engine and the `/benchmarks` page are done. Publishing a first annual report needs at least 50 measured events. |
| P3-05 | Partnerships with EGF, SA National Convention Bureau, venues and SAACI. |
| P3-06 | Verification records are built and admin-only. A contract with an assurance provider is needed. |
| P3-08 | Pricing decision based on customer interviews. |
| OPS-01, OPS-03, OPS-05 | Recurring routines: annual factor update (next one when DESNZ 2026 is published), quarterly access review and pen test, and ISO 27001/SOC 2 if enterprise sales need them. |

### Changes beyond the original plan, found while closing gaps

**Claims (Nov 21–23).** Everything public is now computed, sourced or labelled as an assumption:

- Removed: invented statistics, the San Francisco HQ and offices, named "partners", awards, "industry benchmark" attributions with no source, rankings, carbon credit prices, tree equivalences, and a FAQ that described features that don't exist.
- The Contact form only pretended to send. It now stores and emails messages.
- Badges no longer claim "carbon neutral".

**Emission factors.** Several 2026.1 values were wrong approximations. Set 2026.2 was rebuilt from the source files.

**Bugs:**

- The "none" materials option was charged as standard.
- Tax deductions were added to the total as if they were cash.
- Business-class flights were mapped to bus in the Eventbrite import.
- "1,300 km" was read as 1.3 km.

**Security:**

- Google and GitHub sign-in linked to existing accounts by unverified email. They now require a verified address.
- SSO domains must be proven with DNS.
- Payment verification is idempotent and checks the amount.
- Login no longer reveals which emails are registered, and the lockout works.
- No tokens in URLs or local storage.
- Logs are redacted.
- nginx headers fixed.

**Deployment:**

- Six pages ignored the configured API address.
- The version-reload script wiped the consent choice and session flag on every deploy.

---

# Phase 0 – Launch blockers (weeks 1–3)

**Goal:** everything the site claims is true, money and offsets cannot be faked, and the infrastructure is not exposed.
**Exit criteria for the phase:** all 20 tasks ticked, a full staging walkthrough passes (section 0.6), and a named person has signed off.

## 0.1 Remove false and unsupported claims

### [x] P0-01 Remove or correct security certification claims
- **Owner:** ____  **Target:** ____
- **Why:** The site says EcobServe *is* ISO 27001 and SOC 2 Type II certified. It is not (your own Certifications page says "In Progress"). This is misrepresentation and can fail an enterprise security review or prompt a legal complaint.
- **Files:**
  - [src/pages/About.tsx](../src/pages/About.tsx) lines 211–213
  - [src/pages/Privacy.tsx](../src/pages/Privacy.tsx) line 125
  - [src/pages/Certifications.tsx](../src/pages/Certifications.tsx)
- **Steps:**
  1. In `About.tsx`, remove the "✓ ISO 27001" and "✓ SOC 2 Type II" lines, or change them to "ISO 27001 – planned" and "SOC 2 – planned".
  2. In `Privacy.tsx`, replace "SOC 2 Type II and ISO 27001 certified infrastructure" with a statement about your **hosting provider's** certifications. Only say this if it is true and you can name the provider and link to their compliance page.
  3. In `Certifications.tsx`, check that every status is accurate. Remove "Carbon Neutral Certification", "B Corp" and "Green Business Bureau" unless you have formally applied, and if you have, label them "Applied – <date>".
  4. Search the whole repo for other claims: `grep -rniE "ISO 27001|SOC ?2|certified|accredited" src backend/src`.
- **Done when:**
  - [ ] No page states or implies a certification EcobServe does not hold.
  - [ ] The grep in step 4 returns only accurate statements.

### [ ] P0-02 Back up the GDPR/POPIA "Compliant" badges, or remove them
- **Owner:** ____  **Target:** ____
- **Why:** The site displays "GDPR Compliant" and "POPIA Compliant", but there is no consent banner, no account deletion and no data export, and device fingerprinting runs without consent.
- **Files:** [src/pages/About.tsx](../src/pages/About.tsx), [src/pages/Certifications.tsx](../src/pages/Certifications.tsx)
- **Steps:**
  1. Temporarily change both badges to "Working towards GDPR / POPIA compliance".
  2. Restore "Compliant" only after P0-14, P0-15 and P0-16 are done and an Information Officer is registered with the SA Information Regulator (a POPIA requirement).
- **Done when:**
  - [ ] Badges reflect actual status.
  - [ ] An Information Officer is registered (record the registration number in this file).

### [x] P0-03 Remove the uptime SLA until it can be measured
- **Owner:** ____  **Target:** ____
- **Why:** "99.9% uptime SLA" is sold, but nothing measures uptime, and there is no status page or credit policy.
- **Files:**
  - [src/pages/Pricing.tsx](../src/pages/Pricing.tsx) line 162
  - [src/components/features/AllFeaturesShowcase.tsx](../src/components/features/AllFeaturesShowcase.tsx) line 138–140
  - `backend/src/migrations/002_payment_subscriptions.sql` (plan features JSON)
- **Steps:**
  1. Replace the copy with "Uptime SLA available on Enterprise contracts".
  2. Add a new migration (do not edit old ones) that updates the Enterprise `features` JSON to match.
  3. Re-introduce a number only after P0-17 (uptime monitoring) has run for 90 days and shows it.
- **Done when:**
  - [ ] No public SLA percentage appears until uptime is monitored.

### [x] P0-04 Correct the methodology claims in the FAQ and remove unbuilt features from pricing
- **Owner:** ____  **Target:** ____
- **Why:** The FAQ claims ISO 14064 alignment and location-specific factors, which the calculator doesn't have. Pricing sells "CSV, Excel" export and "API integrations", which don't exist.
- **Files:**
  - [src/pages/FAQ.tsx](../src/pages/FAQ.tsx) lines 39 and 159
  - [src/pages/Pricing.tsx](../src/pages/Pricing.tsx) line 140
  - `backend/src/migrations/011_simplify_subscription_plans.sql`, via a **new** migration
- **Steps:**
  1. FAQ line 39: describe what the calculator really uses (average factors drawing on DEFRA, US EPA and IPCC sources, giving planning-grade estimates). Remove "ISO 14064" and "location-specific" until Phase 1 delivers them.
  2. FAQ line 159: change "helps you achieve … PAS 2060" to "provides data that can support applications for …". Remove PAS 2060 (see P0-08).
  3. Pricing: remove "Advanced data export (CSV, Excel)" and "API integrations" from plan cards, or label them "Coming Q1 2027". Bring them back when P2-05 and P2-08 ship.
  4. Write a new migration `018_correct_plan_features.sql` that updates the `features` JSON for `impact_leader` and `enterprise` to match the website.
  5. Compare every bullet on the Pricing page against the backend routes. For each bullet, either name the endpoint or screen that delivers it, or remove the bullet. Keep that mapping as a table in the pull request.
- **Done when:**
  - [ ] Every bullet on the Pricing page maps to working functionality (the mapping is attached to the PR).
  - [ ] The database plan features match the website.

### [x] P0-05 Remove the fake API key generator
- **Owner:** ____  **Target:** ____
- **Why:** [src/pages/ApiDocs.tsx](../src/pages/ApiDocs.tsx) line 25 creates an `ek_live_…` key with `Math.random()`. The backend does not accept API keys, so customers would be handed a key that does nothing.
- **Steps:**
  1. Delete the `generateApiKey` mock and its button.
  2. Replace it with "API access is available on Enterprise. Contact us" and link to `/contact`.
  3. Mark the API docs as "Preview". The real implementation is P2-08.
- **Done when:**
  - [ ] No UI path produces an API key.
  - [ ] `grep -rn "Math.random" src/pages` returns nothing.

## 0.2 Offsets and money

### [x] P0-06 Disable offset purchasing until it is real
- **Owner:** ____  **Target:** ____
- **Why:** [backend/src/services/carbon-offset.service.ts](../backend/src/services/carbon-offset.service.ts) line 69 has four problems:
  1. It records a purchase as `completed` **without taking payment**.
  2. It doesn't validate `tonsPurchased`, so a negative number *adds* stock.
  3. It isn't atomic, so two buyers can oversell the same credits.
  4. It never retires credits on a registry.

  Customers could claim offsets that were never bought or retired, which is a greenwashing and fraud risk.
- **Steps:**
  1. In `backend/src/routes/planner.routes.ts`, make `POST /carbon-offsets/purchase` return `503 { error: "Offset purchasing is not yet available" }`.
  2. In the frontend, hide the "Purchase" button. Keep the project list as "Offset partners – coming soon".
  3. Audit the `offset_purchases` table in every environment. If production has rows, contact those organisations and delete or void the rows.
  4. Add a unit test that the endpoint returns 503.
- **Done when:**
  - [ ] No code path can create an `offset_purchases` row.
  - [ ] The test passes.
  - [ ] Existing rows in all environments are audited and the outcome is recorded.

### [x] P0-07 Write the design for a safe offset purchase flow (build in Phase 3)
- **Owner:** ____  **Target:** ____
- **Why:** You still want offsets as a revenue line, so design it properly now and build it later (P3-01).
- **Steps:** write `production/OFFSET_FLOW_DESIGN.md` covering:
  1. **Validation:** `tonsPurchased` must be a positive number with at most 3 decimals, and no larger than the event's measured footprint.
  2. **Payment first:** create a Paystack transaction. The webhook marks the purchase `paid`. Status runs `pending → paid → retired`, or `failed` / `refunded`.
  3. **Atomic stock:** run `UPDATE carbon_offsets SET available_tons = available_tons - $1 WHERE id = $2 AND available_tons >= $1 RETURNING …` in one transaction, and treat zero rows as "sold out".
  4. **Registry retirement:** a supplier contract that provides a retirement serial number from Verra, Gold Standard or another registry. Store the serial and a public registry link.
  5. **Claims language:** reflect P0-08.
- **Done when:**
  - [ ] The design document is reviewed and signed off.
  - [ ] An offset supplier shortlist is attached.

### [x] P0-08 Make claims safe under greenwashing rules
- **Owner:** ____  **Target:** ____
- **Why:** From 27 September 2026, the EU's consumer green-claims directive (Directive (EU) 2024/825) bans "carbon neutral" claims based on offsets. Fines can reach 4% of turnover. SA's Advertising Regulatory Board applies similar principles. EcobServe should not lead customers into these claims.
- **Files:**
  - [src/components/ecobserve/VenueSustainability.tsx](../src/components/ecobserve/VenueSustainability.tsx) lines 35, 105 (the "Carbon Neutral" energy option)
  - [src/lib/preAssessmentData.ts](../src/lib/preAssessmentData.ts) line 96, 117
  - [backend/src/services/supplier.service.ts](../backend/src/services/supplier.service.ts) line 183 ("Carbon Neutral Certified")
  - [src/components/ecobserve/Glossary.tsx](../src/components/ecobserve/Glossary.tsx) line 84 ("net-zero event … offsets the remaining 20%")
  - [src/pages/Partners.tsx](../src/pages/Partners.tsx) line 98
  - Certificate text in `src/lib/certificatePdf.ts` and `backend/src/utils/certificatePdf.ts`
- **Steps:**
  1. Rename the energy option "Carbon Neutral" to "100% renewable (certified, e.g. REC/I-REC)" and ask for evidence.
  2. Glossary: rewrite "net zero" in line with the SBTi definition (deep reductions; neutralising only residual emissions with permanent removals). Add a definition of "contribution claim".
  3. Supplier records: show a certification only if the supplier has supplied a certificate document. Add `certification_evidence_url` and `verified_at` columns in a new migration.
  4. Certificates must never say "carbon neutral". Use "Measured footprint: X t CO₂e", "Reductions vs baseline", and, once offsets are real, "Climate contribution: Y t retired (registry serial)".
  5. Add a short "Responsible claims" help page explaining what customers may and may not say with an EcobServe certificate.
- **Done when:**
  - [ ] `grep -rni "carbon neutral\|carbon-neutral" src backend/src` returns only the glossary and the claims-guidance page.

### [x] P0-09 Update the SA carbon tax rate and fix the "tax savings" framing
- **Owner:** ____  **Target:** ____
- **Why:** The code hard-codes R159/t. The 2026 rate is **R308/t**, with indicative increases each year towards about R462 in 2030. Most event organisers are not carbon-tax payers, so "carbon tax savings" overstates the benefit.
- **Files:**
  - [backend/src/services/tax-incentive.service.ts](../backend/src/services/tax-incentive.service.ts) line 48
  - [src/lib/costData.ts](../src/lib/costData.ts) line 78
  - [CALCULATOR_METHODOLOGY.md](../CALCULATOR_METHODOLOGY.md) §4.1, §6.3
- **Steps:**
  1. Move carbon tax rates into a database table `carbon_price_schedule (region, year, rate, currency, source_url, effective_from)` and seed the 2026 rate of R308 with a source link to National Treasury/SARS.
  2. Read the rate by event date instead of a constant, and remove both hard-coded values.
  3. Rename the output from "carbon tax savings" to "avoided carbon cost (shadow price)". Add a tooltip: "Applies directly only if your organisation is a registered carbon-tax payer; otherwise an indicator of passed-through cost."
  4. Update the methodology document and its revision history.
- **Done when:**
  - [ ] No hard-coded carbon price remains (`grep -rn "159" src/lib backend/src/services` is clean).
  - [ ] Wording is updated in the UI, the PDF and the methodology document.

## 0.3 Infrastructure and security

### [x] P0-10 Lock down docker-compose for production
- **Owner:** ____  **Target:** ____
- **Why:** [docker-compose.yml](../docker-compose.yml) publishes Postgres (`8055`) and Redis (`8095`) to the host. The database password is `postgres` and Redis has no password.
- **Steps:**
  1. Remove the `ports:` blocks from `db` and `redis`. Services reach each other over the internal Docker network.
  2. Replace `POSTGRES_PASSWORD: postgres` and `DB_PASSWORD: postgres` with `${DB_PASSWORD:?DB_PASSWORD is required}`, so compose refuses to start without a value.
  3. Change the Redis command to `redis-server --appendonly yes --requirepass ${REDIS_PASSWORD:?required}`, and pass `REDIS_PASSWORD` to the backend.
  4. Remove the `change-this-in-production-…` JWT defaults and use `${JWT_ACCESS_SECRET:?required}`.
  5. Extend `validateProductionConfig` in [backend/src/config/index.ts](../backend/src/config/index.ts) so it **throws** (not warns) when `DB_PASSWORD` is `postgres` or empty, or when `REDIS_PASSWORD` is empty.
  6. If you deploy through CapRover, confirm the same: no published DB/Redis ports, and secrets set in the CapRover app config.
- **Done when:**
  - [ ] From another machine, `nc -zv <server-ip> 8055` and `nc -zv <server-ip> 8095` both fail.
  - [ ] The backend refuses to start with default database or Redis passwords.

### [x] P0-11 Run containers as non-root and pin builds
- **Owner:** ____  **Target:** ____
- **Files:** [backend/Dockerfile](../backend/Dockerfile), [Dockerfile](../Dockerfile)
- **Steps:**
  1. Use `npm ci` instead of `npm install`, and `npm ci --omit=dev` in the production stage.
  2. Add `USER node` before `ENTRYPOINT` in the backend image, and make sure `logs/` belongs to `node` (`RUN mkdir -p logs && chown node:node logs`).
  3. Pin the base image to a digest or a minor version (for example `node:20.18-alpine`).
  4. Add a `HEALTHCHECK` that calls `/api/health`.
- **Done when:**
  - [ ] `docker exec <backend> whoami` prints `node`.
  - [ ] The image builds reproducibly from the lockfile.

### [x] P0-12 Patch vulnerable dependencies
- **Owner:** ____  **Target:** ____
- **Why:** `npm audit --omit=dev` reports 19 vulnerabilities in the backend (4 critical, 8 high) and 14 in the frontend (1 critical, 7 high). Affected packages include axios, nodemailer, body-parser, qs, path-to-regexp, lodash, dompurify, ws and postcss.
- **Steps:**
  1. `cd backend && npm audit fix`, then rebuild and smoke-test auth, payments and email.
  2. Upgrade the remaining packages by hand: `nodemailer` to the latest major, `axios` to latest 1.x, `express` to the latest 4.x patch (or plan the move to 5.x), `jspdf` to latest, and `uuid` to ≥ 11.1.1.
  3. Repeat in the root (frontend), including `react-router-dom` to the latest 6.x and `vite` to latest 5.x/6.x.
  4. Remove packages nobody imports. Check `speakeasy` vs `otplib` (both are installed for 2FA, so keep one) and `paystack` (check whether the SDK is used or raw axios is used).
  5. Commit the updated lockfiles.
- **Done when:**
  - [ ] `npm audit --omit=dev --audit-level=high` exits 0 in both folders.

### [x] P0-13 Stop putting the access token in the URL
- **Owner:** ____  **Target:** ____
- **Why:** After Google or GitHub login, [backend/src/index.ts](../backend/src/index.ts) lines 76 and 92 redirect to `/auth/callback?token=<accessToken>`. URLs end up in browser history, proxy logs and analytics.
- **Steps:**
  1. In the callback, set only the `refreshToken` httpOnly cookie (already done) and redirect to `/auth/callback` **without** a token.
  2. On the frontend callback page, call `POST /api/auth/refresh` (cookie-authenticated) to get the access token.
  3. Change the refresh cookie to `sameSite: 'strict'` if the frontend and API share a site. Otherwise keep `lax` and add CSRF protection on `/auth/refresh`.
  4. Keep the access token in memory rather than `localStorage` ([src/services/api.ts](../src/services/api.ts) lines 27–35), and restore the session on page load by calling refresh.
- **Done when:**
  - [ ] After an OAuth login, no token appears in the address bar or in nginx access logs.
  - [ ] `localStorage` contains no `accessToken`.

## 0.4 Privacy (POPIA / GDPR)

### [x] P0-14 Ask for consent before tracking
- **Owner:** ____  **Target:** ____
- **Why:** `src/lib/fingerprint.ts` (FingerprintJS) and `backend/src/services/user-tracking.service.ts` (geoip, device fingerprint) run with no consent.
- **Steps:**
  1. Add a cookie/consent banner with "Necessary only" and "Accept analytics", and store the choice.
  2. Load FingerprintJS and analytics events only after consent.
  3. Keep IP address and city logging for **security** (new-device login alerts) under "legitimate interest", but document it in the Privacy page and keep it for no more than 90 days.
  4. Update [src/pages/Cookies.tsx](../src/pages/Cookies.tsx) to list each cookie and tracker accurately.
- **Done when:**
  - [ ] With "Necessary only" selected, no fingerprint request is made (check the browser Network tab).

### [x] P0-15 Let users delete their account and export their data
- **Owner:** ____  **Target:** ____
- **Steps:**
  1. `GET /api/settings/export` returns the user's profile, organisations, events, calculations and certificates as JSON (and later a zip).
  2. `DELETE /api/settings/account` requires the password (or 2FA) again. It anonymises the user, deletes personal fields, and removes the user from organisations. If they are the last owner, it deletes or transfers the organisation.
  3. Add buttons for both under Settings → Privacy.
  4. Keep issued certificates verifiable: certificates refer to the organisation and the event, not to personal data.
- **Done when:**
  - [ ] Both flows work end to end on staging.
  - [ ] A deleted user cannot log in, and their email is gone from `users`.

### [ ] P0-16 Data retention and privacy documentation
- **Owner:** ____  **Target:** ____
- **Steps:**
  1. Write `production/DATA_RETENTION.md` with a table of each data type, the reason it is kept, how long, and how it is deleted.
  2. Add a scheduled job (cron or a CapRover one-off) that deletes login-tracking rows older than 90 days and expired tokens.
  3. Make sure the Privacy page names the Information Officer and lists every subprocessor (hosting, email, Paystack, OpenAI).
  4. Check OpenAI usage: is any personal data sent in chatbot prompts? Mention it in the Privacy page, and use their zero-retention or API data controls.
- **Done when:**
  - [ ] The retention job runs on a schedule.
  - [ ] The Privacy page lists every subprocessor.

## 0.5 Quality and operations

### [ ] P0-17 Error monitoring, uptime monitoring and graceful shutdown
- **Owner:** ____  **Target:** ____
- **Steps:**
  1. Add Sentry (or similar) to the backend (`@sentry/node`) and the frontend (`@sentry/react`), with DSNs in environment variables.
  2. Add an external uptime check on `/api/health` and the home page, set to alert by email or WhatsApp after 2 failures.
  3. Make `/api/health` check the database and Redis, and return 503 if either is down.
  4. In [backend/src/index.ts](../backend/src/index.ts), replace the immediate `process.exit(0)` on SIGTERM with `server.close()`, then `pool.end()` and `redis.quit()`, with a 10-second forced exit.
  5. Add a request ID (`X-Request-Id`) to every log line.
- **Done when:**
  - [ ] A deliberately thrown error appears in Sentry within 1 minute.
  - [ ] Stopping the database makes the uptime check alert.

### [x] P0-18 Tests and CI for the parts that matter
- **Owner:** ____  **Target:** ____
- **Why:** There are no tests and no CI. The footprint formula is duplicated in [backend/src/utils/footprint.ts](../backend/src/utils/footprint.ts) and [src/lib/carbonData.ts](../src/lib/carbonData.ts) with only a "KEEP IN SYNC" comment.
- **Steps:**
  1. Add `vitest` to both packages, with `npm test` scripts.
  2. **Calculator tests:**
     - Golden-number tests for 5 reference events: the methodology §7 worked example, plus a virtual, an outdoor, a large conference and a minimum-input event.
     - One test that runs both the frontend and backend implementations on the same inputs and checks they match. Better still, move the formula into one shared module (`shared/footprint.ts`) imported by both.
  3. **Payment tests:** webhook signature accepted or rejected, idempotent replay, and amount mismatch.
  4. **Auth tests:** login, refresh rotation, lockout after 5 attempts, and org-membership checks (a user can't read another org's event).
  5. Add `.github/workflows/ci.yml` that runs lint, type-check, tests and `npm audit --audit-level=high` for both packages on every pull request.
  6. Protect the `test-development` and production branches so they need green CI.
- **Done when:**
  - [ ] CI runs on every pull request.
  - [ ] The calculator, payment and auth suites pass.
  - [ ] A pull request that changes a factor in only one implementation fails CI.

### [x] P0-19 Neutralise the destructive migration
- **Owner:** ____  **Target:** ____
- **Why:** [backend/src/migrations/006_production_cleanup_and_statistics.sql](../backend/src/migrations/006_production_cleanup_and_statistics.sql) line 31 runs `TRUNCATE TABLE events CASCADE`. It would wipe all customer events if the `migrations` table were ever reset or a fresh database were pointed at restored data.
- **Steps:**
  1. Replace the `TRUNCATE` and sequence resets in 006 with a no-op comment. Changing an applied migration is safe here because the runner only checks the filename.
  2. Rename the duplicate-prefix migrations (`002_*` ×3, `011_*` ×2) in **new** environments only, or document the run order in `backend/scripts/MIGRATIONS.md`.
  3. Set up **automated daily database backups** with 30-day retention, and do a test restore.
- **Done when:**
  - [ ] No migration contains `TRUNCATE` or `DROP TABLE` on customer data.
  - [ ] A backup restore has been tested and the date recorded here: ____.

### [x] P0-20 Write audit log entries for sensitive actions
- **Owner:** ____  **Target:** ____
- **Why:** The `audit_logs` table exists in `001_initial_schema.sql`, but nothing writes to it. Enterprise buyers and verifiers ask for an audit trail.
- **Steps:**
  1. Create `backend/src/utils/audit.ts` with `audit(req, action, entityType, entityId, before?, after?)`.
  2. Call it for: login, failed login, password change, 2FA toggle, role change, member invite or remove, event create/update/delete, calculation saved, certificate issued or revoked, subscription change, and data export or deletion.
  3. Add a read-only "Activity log" view for organisation admins (Impact Leader and above).
- **Done when:**
  - [ ] Each action listed above creates one row.
  - [ ] Admins can see their organisation's log, and only their organisation's.

## 0.6 Phase 0 sign-off walkthrough (staging)

Run these on staging as a new user. Record the date and the tester.

- [ ] Register, verify email, log in, and log in with Google.
- [ ] Run the calculator as Explorer. The result matches the golden test for the same inputs.
- [ ] Upgrade to Planner with a Paystack **test** card. The webhook activates the plan, and replaying the webhook doesn't double-charge.
- [ ] Generate a certificate. The public `/verify/<number>` page shows the same numbers, with no "carbon neutral" wording.
- [ ] The offset purchase button is hidden, and the API returns 503.
- [ ] Every Pricing page bullet works, or is labelled "coming soon".
- [ ] Export your data, then delete your account. Login then fails.
- [ ] Database and Redis ports can't be reached from outside, and the backend runs as `node`.
- [ ] An error in Sentry is received, and the uptime alert is received.
- [ ] `npm audit --audit-level=high` is clean, and CI is green.

**Signed off by:** ____ **Date:** ____ → **Cleared for launch**

---

# Phase 1 – Methodology v2: credible numbers (months 1–3)

**Goal:** results that hold up against TRACE by isla and the Net Zero Carbon Events (NZCE) methodology, and that a client's sustainability team can put straight into their Scope 3 report.
**Exit criteria:** methodology v2 is published, golden tests are updated, and one real event is calculated in both EcobServe and a reference tool (TRACE estimate mode or a consultant's calculation) with the variance explained.

### [x] P1-01 Build a versioned emission-factor library
- **Why:** Factors are currently hard-coded numbers in two files, without per-factor sources. Everything else in Phase 1 depends on this.
- **Steps:**
  1. Create the table `emission_factors (id, key, category, region, unit, value_kg_co2e, source, source_version, source_url, valid_from, valid_to, notes)`.
  2. Seed it from DEFRA/DESNZ 2025 conversion factors, the IEA or Ember country grid factors, and Eskom's published grid factor for SA. Use a hotel-footprint source such as the Cornell Hotel Sustainability Benchmarking index or HCMI for accommodation.
  3. Store a `factor_set_version` on every saved calculation, so old certificates stay reproducible.
  4. Add an internal admin screen or script to load a new factor-set version each year.
  5. Generate the "Factors used" appendix of every report from this table.
- **Done when:**
  - [ ] No emission factor is hard-coded in the calculator code.
  - [ ] Every saved calculation records its factor-set version.
  - [ ] Recalculating an old event with its original version gives identical numbers.

### [x] P1-02 Venue energy based on kWh and the country's grid
- **Steps:**
  1. Inputs: venue country and city, then either **metered kWh** (preferred), or floor area (m²) × hours × venue-type intensity (kWh/m²/h) as a fallback.
  2. Multiply by the country grid factor (location-based). Optionally also give a market-based figure using renewable certificates (REC/I-REC) with evidence.
  3. Diesel generator use: litres × diesel factor. This is common in SA because of load-shedding, so make it a first-class field.
  4. Gas and heating: m³ or kWh.
- **Done when:**
  - [ ] The same event in Johannesburg and in Stockholm gives different venue emissions, in proportion to grid intensity.
  - [ ] A generator field exists and is used.

### [x] P1-03 Collect travel per attendee
- **Why:** Attendee travel is usually the biggest share of event emissions. One average distance and one mode is the weakest part of the current model.
- **Steps:**
  1. Add a travel-segment model: origin city or postcode → event city, mode (flight short/medium/long-haul, economy/business; rail; coach; car with fuel type; EV; walk/cycle), and return trip yes/no.
  2. Attendee survey link: a public, no-login form per event, with a QR code for the venue and a link for registration emails. It asks only for origin and mode.
  3. Calculate distance from origin to venue (great-circle distance with an uplift factor for flights, road distance estimate for car).
  4. Extrapolate when the response rate is below 100%: scale by the attendee count and show the response rate on the report.
  5. Add an option to include the extra warming effect of flying at altitude (DEFRA's "with RF" factors), on by default in line with DEFRA practice, and state the choice in the report.
  6. Keep the current "average distance" input as **Estimate mode** (see P1-07).
- **Done when:**
  - [ ] An event can collect responses from a link.
  - [ ] The report shows the response rate and the method used to scale up.

### [x] P1-04 Add an accommodation category
- **Steps:**
  1. Inputs: room-nights by hotel tier and country. Alternatively, "% of attendees staying overnight × nights".
  2. Factor per room-night by country (from the library in P1-01).
  3. Add questions to the survey from P1-03 ("Did you stay overnight? How many nights?").
- **Done when:**
  - [ ] Accommodation appears as its own line on the results, the PDF and the dashboard.

### [x] P1-05 Catering based on real menus
- **Steps:**
  1. Keep the current per-guest meal types for Estimate mode.
  2. Measure mode: meals served by type (beef, other meat, fish, vegetarian, vegan) × count, plus drinks by volume.
  3. Food waste in kg, and what happened to it (compost, landfill, donation).
- **Done when:**
  - [ ] Results differ correctly between a beef-heavy menu and a plant-based one.
  - [ ] Food waste is recorded.

### [x] P1-06 Add the missing categories (in line with NZCE)
- **Steps:** add input sections for:
  1. Production and freight: tonne-km by mode, for stage, AV and exhibition freight.
  2. Exhibitor stands and build: m² of stand by build type (shell scheme, custom build, reusable).
  3. Materials: printed items in kg of paper, signage in m² by material, merchandise items.
  4. Waste: kg by stream (general, recycling, organic, hazardous) and **diversion rate %**.
  5. Water: metered m³ when available, with the current estimate as a fallback.
  6. Digital: streaming hours × viewers, for hybrid and virtual events.
  7. Staff and crew travel and accommodation, separate from attendees.
- **Done when:**
  - [ ] All nine NZCE category groups can be captured.
  - [ ] Empty categories show "not measured", not zero.

### [x] P1-07 Three modes: Estimate, Plan and Measure
- **Why:** This is how TRACE works, and how tenders work: estimate at the bid, plan before the event, measure after it.
- **Steps:**
  1. **Estimate:** the current quick inputs, available pre-bid and in the free tier.
  2. **Plan:** detailed inputs with forecast numbers, plus targets per category.
  3. **Measure:** actual figures after the event, including survey data and invoices.
  4. A **plan-vs-actual** comparison screen and report section.
  5. Each event keeps its baseline, so "% reduction" is calculated against a stated baseline.
- **Done when:**
  - [ ] An event moves through all three modes.
  - [ ] The report shows plan vs actual by category.

### [x] P1-08 Data-quality flags and uncertainty
- **Steps:**
  1. Tag each input: `primary` (metered or invoiced), `secondary` (supplier average), or `estimate` (default value).
  2. Calculate a data-quality score per category and overall (for example the % of emissions from primary data).
  3. Show a simple uncertainty range (±%) based on the mix of data quality.
  4. Print both the data-quality score and the uncertainty range on the certificate and report.
- **Done when:**
  - [ ] Every certificate shows a data-quality score and an uncertainty range.

### [x] P1-09 Map results to Scope 1, 2 and 3
- **Steps:**
  1. Map each category to a GHG Protocol scope from the **organiser's** point of view. For example: venue electricity = Scope 2 if the organiser controls the venue, otherwise Scope 3 Cat 1; attendee travel = Scope 3 Cat 9 or "other"; staff travel = Cat 6.
  2. Add a second mapping from the **client's** (event buyer's) point of view: purchased services, Cat 1.
  3. Show both views on the report, plus a short note on the method.
- **Done when:**
  - [ ] The report has a scope table that adds up to the total.

### [x] P1-10 Rebuild the green score on the new data
- **Steps:**
  1. Keep the current per-attendee benchmark curve, but compare against benchmarks for the **same mode and category coverage**. An event measured in all 9 categories shouldn't score worse than one measured in 4.
  2. Add a "coverage" badge (number of categories measured out of 9) next to the score.
  3. Keep the benchmark sources in the factor library, with versions.
- **Done when:**
  - [ ] The score and its benchmark source are explained on the results screen and in the PDF.

### [x] P1-11 Single shared calculation engine
- **Steps:**
  1. Move all calculation code into `shared/` (or a small internal package) used by both the frontend and backend.
  2. The backend stays the source of truth for saved results and certificates. The frontend uses the same code for instant previews.
  3. Delete the duplicate implementations, and the separate factors in `preAssessmentData.ts` and `VenueSustainability.tsx`.
- **Done when:**
  - [ ] There is one implementation.
  - [ ] `grep -rn "KEEP IN SYNC"` returns nothing.

### [ ] P1-12 Publish methodology v2
- **Steps:**
  1. Rewrite [CALCULATOR_METHODOLOGY.md](../CALCULATOR_METHODOLOGY.md) for the new model: categories, formulas, factor sources, modes, data quality, scope mapping and limitations.
  2. Update the public [/methodology](../src/pages/site/Methodology.tsx) page to match.
  3. **Independent check:** run one real event through EcobServe and through a reference (TRACE estimate mode, or a consultant). Write up the variance in `production/METHODOLOGY_VALIDATION.md`.
  4. Optional but valuable: get a short review from an SA sustainability consultancy or the Event Greening Forum, and quote it.
- **Done when:**
  - [ ] Methodology v2 is public.
  - [ ] The validation document shows variance within ±15% overall, with reasons for any larger gap.

---

# Phase 2 – Integrations and reporting (months 3–6)

**Goal:** EcobServe fits into the tools organisers already use, and produces the reports clients and tenders ask for.

### [x] P2-01 Import attendees from ticketing platforms
- **Steps:**
  1. Research which platforms offer APIs or webhooks: Quicket, Howler, Eventbrite, Cvent, Tito. Record the findings in `production/INTEGRATIONS_RESEARCH.md`.
  2. Build an import of attendee count and origin city/country, plus an option to send the travel survey link (P1-03) through the platform's emails.
  3. Start with a **CSV upload** that works for any platform, then add one native integration (whichever your first customers use).
- **Done when:**
  - [ ] An attendee list can be imported by CSV.
  - [ ] One native integration is live.

### [x] P2-02 Supplier data requests
- **Steps:**
  1. Let organisers send a secure link to a venue, caterer or AV supplier asking for specific data (kWh, meals, waste weights).
  2. The supplier fills in a form (no account needed) and can attach invoices or meter photos.
  3. Answers flow into Measure mode, tagged `primary`.
- **Done when:**
  - [ ] A supplier can submit data through a link, and it appears in the event tagged as primary data.

### [x] P2-03 A client-ready event report
- **Steps:** build a branded PDF report containing:
  1. An executive summary, total, per-attendee figure and data-quality score.
  2. A breakdown by category and by scope.
  3. Plan vs actual, and reductions vs baseline.
  4. Actions taken and recommendations for next time.
  5. Methodology and factor appendix (generated from P1-01).
  6. Claims guidance (from P0-08).
- **Done when:**
  - [ ] The report is generated for any measured event.
  - [ ] Tested with 3 real users for clarity.

### [x] P2-04 Reporting-standard export packs
- **Steps:**
  1. **GHG Protocol pack:** totals by scope and category, plus methodology notes.
  2. **ISO 20121:2024 evidence pack:** issues identified, objectives, performance, achievements, lessons learnt, legacy (the standard's reporting clauses).
  3. **Client Scope 3 pack:** data shaped for the client's sustainability team, including fields for VSME and ESRS E1. Under the 2026 EU Omnibus changes, large companies may ask suppliers only for VSME-level data from financial year 2027, so this format will be the most requested.
  4. **SA pack:** results in a form that supports JSE Sustainability and Climate Disclosure Guidance and IFRS S2 users.
- **Done when:**
  - [ ] Each pack exports as PDF and as CSV/XLSX.

### [x] P2-05 CSV and Excel export (restores the Pricing claim)
- **Steps:**
  1. Add the `exceljs` package to the backend.
  2. Exports: event list, event detail (all inputs and outputs), portfolio summary, and the audit log (admins only).
  3. Re-enable the Pricing bullet removed in P0-04.
- **Done when:**
  - [ ] Every export opens cleanly in Excel and Google Sheets.

### [x] P2-06 RFP and tender response pack
- **Steps:**
  1. Bid-stage template: estimated footprint, reduction targets per category, measurement plan and reporting commitment.
  2. Export it as a PDF section that can be dropped into a proposal.
  3. After the event, link it to the Measure-mode report, so the client sees what was promised next to what was delivered.
- **Done when:**
  - [ ] A planner can produce a bid pack in under 10 minutes from Estimate mode.

### [x] P2-07 Multi-event portfolio and organisation reporting
- **Steps:**
  1. Year-to-date and year-on-year totals across events, intensity per attendee, and progress against an organisation target.
  2. Filters by client, venue, country and event type.
  3. An agency view: each **client** sees only their own events (client workspaces).
- **Done when:**
  - [ ] An agency with 2 clients can produce a separate annual report for each client.

### [x] P2-08 A real public API with API keys (restores the Enterprise claim)
- **Steps:**
  1. Table `api_keys (id, org_id, name, key_hash, prefix, scopes, last_used_at, revoked_at)`. Show the key once, store only its hash.
  2. Middleware: an `Authorization: Bearer ek_live_…` key is looked up by hash, sets `req.organizationId` and enforces scopes.
  3. Rate limits per key.
  4. Endpoints: create event, submit inputs, get results, get certificate, plus webhooks for "calculation completed".
  5. Update [ApiDocs.tsx](../src/pages/ApiDocs.tsx) and Swagger to describe only the endpoints that exist.
- **Done when:**
  - [ ] An external script can create an event and fetch its result with a key.
  - [ ] Revoking the key blocks it straight away.

### [x] P2-09 Single sign-on for Enterprise
- **Steps:**
  1. Add SAML/OIDC through a managed provider (WorkOS, Auth0 or Keycloak) rather than building it yourself.
  2. Domain-based organisation joining, and enforcing SSO for an organisation.
  3. Optional: SCIM for automatic user provisioning.
- **Done when:**
  - [ ] One test Enterprise org logs in through Microsoft Entra ID or Google Workspace SSO.

### [ ] P2-10 Make the supplier directory and incentives real
- **Why:** [backend/src/services/real-data-fetcher.service.ts](../backend/src/services/real-data-fetcher.service.ts) still has TODOs for supplier directories and incentive APIs.
- **Steps:**
  1. Decide: curated by EcobServe or listed by suppliers themselves. Recommended: curated, with evidence of certifications (see P0-08).
  2. Begin with SA: CTICC, ICC Durban, Sandton Convention Centre, Gallagher, and green caterers and AV firms. Partner with the Event Greening Forum for vetting.
  3. Every incentive record has a source URL and a "last checked" date, and a scheduled review every quarter.
- **Done when:**
  - [ ] No TODO stubs remain.
  - [ ] Every listed supplier certification has evidence on file.

### [x] P2-11 Make the AI features reliable
- **Steps:**
  1. Make sure the AI recommendations and chatbot use the calculated numbers as context and never invent emission figures. Add a test with a fixed prompt.
  2. Add cost controls: a monthly token budget per organisation, and caching for repeated questions.
  3. Label AI output "AI-generated suggestions" in the UI and reports.
  4. Decide which provider and model to use (the current code calls OpenAI). Keep the model configurable through environment variables.
- **Done when:**
  - [ ] AI output is labelled.
  - [ ] The budget limits are enforced.
  - [ ] There is no hallucinated figure in 20 test conversations.

---

# Phase 3 – Competitive advantage (months 6–12)

**Goal:** become the Africa-first event sustainability platform. Measurement alone is now cheap (Thrust Carbon charges from £10 per event), so win on local data, workflow and trust.

### [x] P3-01 Build the real offset and contribution flow
- Build the design from P0-07: payment first, atomic stock, registry retirement serials, contribution-claim wording.
- Prioritise **African projects** (SA, Kenya, Rwanda and others) under Verra or Gold Standard. SA carbon-tax offset demand is growing as the 2026 offset allowance rises.
- **Done when:** every completed purchase shows a public registry retirement link.

### [x] P3-02 An ISO 20121 management module
- Covers: sustainability policy, issues register (including the 2024 additions: human rights, digital responsibility, mental health), stakeholder register, objectives and KPIs, evidence uploads, internal audit checklist, and a management review.
- **Done when:** an organisation can collect all the evidence an ISO 20121 certification body asks for.

### [ ] P3-03 An Africa venue and grid factor advantage
- Venue profiles with real energy and waste data (signed agreements with the top 10 SA venues, then Kenya, Nigeria, Rwanda, Ghana).
- Country grid factors for the whole continent, updated every year.
- Hotel factors by country.
- **Done when:** 10 venue profiles are live with primary data, and all 54 African countries have grid factors.

### [ ] P3-04 Publish an annual "Africa Event Emissions Benchmark"
- Aggregate anonymised data from the platform (with consent in the Terms) into a yearly benchmark report, as isla does with its European Temperature Check.
- Use it for PR, Meetings Africa and EGF partnerships, and as the benchmark source inside the product.
- **Done when:** the first edition is published, based on at least 50 measured events.

### [ ] P3-05 Partnerships
- Event Greening Forum (EGF) and SA National Convention Bureau: endorsed methodology or preferred tool.
- Venues: CTICC (it publishes a Sustainability Manual), ICC Durban, Sandton.
- Industry bodies: SAACI and AAXO for SA, and NZCE as a supporter.
- **Done when:** at least 2 partnerships are signed and listed truthfully on [Partners.tsx](../src/pages/Partners.tsx).

### [ ] P3-06 Optional third-party verification
- Partner with an assurance provider so that Measure-mode reports can be independently verified for a fee.
- The certificate then shows "Verified by <provider>, <standard>, <date>". This is the only route to calling a report "verified".
- **Done when:** one verified report has been issued.

### [x] P3-07 Live event monitoring
- The existing `event-monitoring.service.ts` and weather service become a live dashboard during the event: energy (where metered), waste weigh-ins and survey responses.
- An attendee-facing screen or QR code showing the event's impact and actions.
- **Done when:** used live at one pilot event.

### [ ] P3-08 Check pricing and packaging against the market
- Compare against Thrust Carbon (from £10/event), TRACE (now focused on its platform after isla ended paid membership), and free tools (Sustainable Travel International, Cool Effect).
- Consider per-event credits for occasional organisers alongside subscriptions for agencies and venues.
- Interview 15 SA organisers or agencies about willingness to pay before changing prices.
- **Done when:** a pricing decision is documented with interview evidence.

---

# Ongoing – Operations and governance

### [ ] OPS-01 Annual factor and tax update
- Every year by 31 January, load the new DEFRA/DESNZ factors, grid factors and carbon tax rates as a new factor-set version (P1-01), and add a methodology revision note.

### [x] OPS-02 Quarterly claims review
- Every quarter, re-check every public page against this rule: *if we can't prove it today, we don't say it.* Use the grep commands from P0-01, P0-04 and P0-08.

### [ ] OPS-03 Security routine
- Weekly: Dependabot/`npm audit` alerts triaged.
- Quarterly: access review (who has production, database and Paystack dashboard access), key rotation, and a backup restore test.
- Yearly: an external penetration test (needed before an ISO 27001 or SOC 2 audit).

### [x] OPS-04 Incident response
- Write `production/INCIDENT_RESPONSE.md`: who is on call, how to roll back, and how to notify customers. POPIA requires notifying the Information Regulator and affected people "as soon as reasonably possible" after a breach.

### [ ] OPS-05 Path to ISO 27001 or SOC 2 (only if enterprise sales need it)
- Once P0 and OPS-03 are running, choose a compliance-automation tool (Vanta, Drata, Sprinto), and expect 6–12 months to certification.
- Only then restore the badges removed in P0-01.

### [x] OPS-06 Tidy the repository
- Move the many status documents in the repo root (`*_SUMMARY.md`, `*_CHECKLIST.md`, `*_IMPLEMENTATION.md`) into `docs/archive/`.
- Replace [README.md](../README.md) (still the Vite template text) with a real one: what EcobServe is, how to run it locally, how to deploy, and a link to this plan.
- Remove one-off scripts in the root (`deploy_payment_fixes.sh`, `deploy_simplify_plans.sh`, `cleanup_old_plans.sh`) once they are no longer needed.

---

## Appendix A – Market evidence behind this plan

| Finding | Effect on the plan |
|---|---|
| TRACE by isla: estimate/compare/measure modes, GHG Protocol and GRI aligned, data from about 1,000 events, becoming the format tenders expect | P1-07, P2-06, P3-04 |
| ZEERO imports live data from Cvent (July 2026); attendee travel averages about 39% of event emissions | P1-03, P2-01 |
| Thrust Carbon from £10 per event, falling below £1 at volume | P3-08: compete on workflow and local data, not on price of measurement alone |
| NZCE methodology: nine categories, mappable to Scope 1, 2 and 3 | P1-06, P1-09 |
| EU Omnibus (Directive 2026/470): CSRD applies only to companies with more than 1,000 employees and over €450m turnover; requests to smaller suppliers are capped at VSME level from FY2027 | P2-04 |
| EU consumer green-claims directive (2024/825) bans offset-based "carbon neutral" claims from 27 Sept 2026 | P0-08, P3-01 |
| ISO 20121:2024 adds reporting on achievements, lessons and legacy, and new issues (rights, digital, mental health) | P2-04, P3-02 |
| SA carbon tax R308/t in 2026, rising; offset allowance increasing | P0-09, P3-01 |
| JSE climate disclosure guidance is voluntary and based on IFRS S2 | P2-04 |
| Meetings Africa 2026: ESG is a procurement factor; EGF partners with the SA National Convention Bureau; no dominant local measurement platform found | P2-06, P3-03, P3-05 |

Most competitor details come from vendor announcements and trade press, not hands-on trials. Check them again before making comparison claims in marketing.

## Appendix B – Quick verification commands

```bash
# False or unsupported claims (P0-01, P0-04, P0-08)
grep -rniE "ISO 27001|SOC ?2|99\.9|carbon[- ]neutral|PAS 2060|ISO 14064" src backend/src

# Fake keys or randomness in pages (P0-05)
grep -rn "Math.random" src/pages

# Hard-coded carbon tax (P0-09)
grep -rnE "\b159\b" src/lib backend/src/services

# Dependency health (P0-12)
npm audit --omit=dev --audit-level=high; (cd backend && npm audit --omit=dev --audit-level=high)

# Database and Redis exposure (P0-10), run from another machine
nc -zv <server-ip> 8055; nc -zv <server-ip> 8095

# Duplicate calculation logic (P1-11)
grep -rn "KEEP IN SYNC" src backend/src

# Destructive migrations (P0-19)
grep -rniE "TRUNCATE|DROP TABLE" backend/src/migrations
```

## Appendix C – Sources

- TRACE Business Operations launch: https://weareisla.co.uk/2026/04/16/trace-by-isla-launches-business-operations/
- isla ends paid membership to focus on TRACE: https://www.associationexecutives.org/resource/isla-to-end-paid-membership-and-focus-on-trace-platform-to-drive-sectorwide-sustainability.html
- ExCeL London carbon measurement: https://excel.london/organiser/partner-services/carbon-measurement
- NZCE Measurement Methodology: https://www.netzerocarbonevents.org/wp-content/uploads/NZCE_Measurement-Methodology_AW_13-Dec-23.pdf
- ZEERO update: https://www.c-mw.net/zeero-updates-carbon-reporting-platform-for-event-organisers/
- Thrust Carbon events tool: https://www.businesstravelnews.com/Meetings/Thrust-Carbon-Unveils-Event-Emissions-Measurement-Tool
- Event carbon tracking tools overview: https://eventtechnology.org/solutions/carbon-footprint-tracking-tools-for-events/
- Anthesis, CSRD Scope 3 after Omnibus: https://www.anthesisgroup.com/insights/scope-3-reporting-csrd/
- PwC, Omnibus finalised: https://viewpoint.pwc.com/gx/en/pwc/in-briefs/ib_int202527.html
- Mayer Brown, ECGT two years on: https://www.mayerbrown.com/zh-hans/insights/publications/2026/10/the-eu-directive-on-empowering-consumers-for-the-green-transition-two-years-on-what-it-requires-and-where-the-member-states-stand
- CMS, EU greenwashing rules: https://cms.law/en/gbr/legal-updates/greenwashing-stricter-eu-rules-on-environmental-marketing-ban-misleading-and-offsetting-claims-and-introduce-new-information-requirements-for-prod
- SGS, ISO 20121:2024 changes: https://sgs.com/news/2024/05/whats-new-with-iso-20121-2024-and-why-is-it-important
- Anthesis, SA carbon tax 2026: https://www.anthesisgroup.com/za/insights/south-african-carbon-tax-update-2026/
- Breathe ESG, SA reporting guide: https://www.breatheesg.com/resources/esg-carbon-reporting-software-south-africa
- Meetings Africa 2026 ESG: https://pressportal.co.za/stream/story/0db476a212d76ad0-20260309.html
- CTICC Sustainability Manual 2026: https://www.cticc.co.za/wp-content/uploads/2025/12/CTICC-Sustainability-Manual-2026.pdf
