# Data Retention Schedule (P0-16)

This is how long EcobServe keeps each type of personal data, and how it is deleted. Automated purges run daily from the backend (`purgeExpiredData` in `backend/src/services/privacy.service.ts`), first about 1 minute after start-up and then every 24 hours.

| Data | Where | Purpose | Lawful basis (POPIA s11 / GDPR art. 6) | Kept for | Deletion |
|---|---|---|---|---|---|
| Account profile (name, email, avatar) | `users` | Provide the service | Contract | Until account deletion | Erased immediately by account deletion (Settings → Privacy) |
| Password hash, 2FA secret | `users`, `user_2fa` | Authentication | Contract | Until account deletion | Erased on deletion |
| Refresh tokens | `refresh_tokens` | Keep users signed in | Contract | 7 days after expiry | Daily purge |
| Email verification / password reset tokens | `email_verification_tokens`, `password_reset_tokens` | Account security | Contract | 7 days after expiry | Daily purge |
| Sign-in location and device records | `user_login_tracking` | Detect unusual sign-ins | Legitimate interest (security) | **90 days** | Daily purge; erased on deletion |
| Sign-in attempts | `login_attempts` | Lockout and brute-force protection | Legitimate interest (security) | **90 days** | Daily purge; erased on deletion |
| Security events | `security_events` | Security investigations | Legitimate interest | **1 year** | Daily purge |
| Product analytics events | `analytics_events` | Improve the product | Consent (cookie banner) | **2 years** | Daily purge; erased on deletion |
| Organisation activity log | `audit_logs` | Accountability, enterprise audit | Legitimate interest / contract | **7 years** | Daily purge. The user link is anonymised on deletion; entries remain |
| AI assistant conversations | `chatbot_conversations` | Conversation history | Contract | Until the user clears it or deletes the account | Erased on deletion |
| Events, calculations, certificates | `events`, `event_carbon_data`, `certificates` | Organisation records; certificate verification | Contract (with the organisation) | For the life of the organisation | Deleted when the organisation is deleted; not linked to a person after account deletion |
| Payment transactions | `payment_transactions`, `subscriptions` | Billing, tax | Legal obligation (Tax Administration Act: 5 years) | **5 years** after the transaction | Manual review each year (see below) |
| Application logs | `backend/logs`, Sentry | Diagnose errors | Legitimate interest | 30 days (log rotation; Sentry plan retention) | Rotation |
| Database backups | backup storage | Disaster recovery | Legitimate interest | **30 days** | `scripts/backup-db.sh` deletes older dumps |

## Account deletion

`DELETE /api/settings/account` runs in one transaction. It:

1. Passes ownership of shared organisations to the longest-standing member.
2. Deletes sign-in tracking, analytics, chatbot history, settings, OAuth links, tokens, 2FA, login attempts, roles and memberships.
3. Erases the profile: the email is replaced with `deleted+<id>@deleted.invalid`, the name, password and avatar are cleared, and the account is deactivated with `deleted_at` set.

Backups expire within 30 days, so deleted data leaves the backups by then.

## Yearly manual review (January, with OPS-01)

- [ ] Delete payment transactions older than 5 years.
- [ ] Confirm that Sentry and log retention settings match this table.
- [ ] Check this schedule against any new tables added during the year.

## Open items (need a person, not code)

- [ ] Register the Information Officer with the SA Information Regulator. The Privacy page already names Estelle Kateregga as Information Officer (1 Dec 2026), so registration must match.
- [ ] Name the hosting and email providers in the Privacy page subprocessor list.
- [ ] Sign data processing agreements (DPAs) with each subprocessor: Paystack, hosting, email, Sentry and OpenAI. Turn on OpenAI's zero-data-retention option if your account is eligible.
