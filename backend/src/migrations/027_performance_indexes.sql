-- Migration 027: indexes for queries that run on every request or every list view.
-- Found by load testing (scripts/load-test.mjs) and EXPLAIN.

-- Session refresh and logout look up refresh tokens by hash; without this every refresh scans the
-- whole table, which grows by one row per sign-in.
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token_hash ON refresh_tokens (token_hash);

-- Events list (latest footprint per event), footprint history and platform benchmarks all read
-- an event's footprints newest first.
CREATE INDEX IF NOT EXISTS idx_event_footprints_event_created ON event_footprints (event_id, created_at DESC);

-- Events list ordering and the monthly plan-limit count.
CREATE INDEX IF NOT EXISTS idx_events_org_created ON events (organization_id, created_at DESC);

-- Suspicious-login check reads a user's most recent sign-ins.
CREATE INDEX IF NOT EXISTS idx_user_login_tracking_user_time ON user_login_tracking (user_id, login_timestamp DESC);
