-- Migration 020: claims clean-up support
--   contact_messages        the Contact form stores real messages (it previously only simulated sending)
--   sustainability_badges   only "measured" badges (no carbon-neutral / eco-certified claims)
--   organizations           benchmark_opt_out for platform benchmarks
--   industry_benchmarks     seeded values without a source marked deprecated (no longer read)

CREATE TABLE IF NOT EXISTS contact_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    email VARCHAR(255) NOT NULL,
    category VARCHAR(40) NOT NULL,
    subject VARCHAR(300) NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'answered', 'spam')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_contact_messages_created ON contact_messages(created_at DESC);

-- ---------------------------------------------------------------
-- Badges: only "measured" badges (no "carbon neutral" / "eco certified" claims)
-- ---------------------------------------------------------------
ALTER TABLE sustainability_badges DROP CONSTRAINT IF EXISTS sustainability_badges_badge_type_check;
UPDATE sustainability_badges SET badge_type = 'measured';
ALTER TABLE sustainability_badges ADD CONSTRAINT sustainability_badges_badge_type_check CHECK (badge_type IN ('measured'));

-- ---------------------------------------------------------------
-- Benchmarks from platform data (P3-04): organisations can opt out of contributing
-- ---------------------------------------------------------------
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS benchmark_opt_out BOOLEAN NOT NULL DEFAULT false;

-- Hand-entered "industry benchmarks" had an invented sample size; they are no longer used.
UPDATE industry_benchmarks SET metadata = COALESCE(metadata, '{}'::jsonb) || '{"deprecated": "seeded values without a source; not used"}'::jsonb;
