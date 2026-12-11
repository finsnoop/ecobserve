-- Migration 024: Phase 3 (production plan P3-01, P3-02, P3-06)
--   offset_purchases       payment reservation expiry, currency
--   iso20121_records       ISO 20121:2024 management-system records per organisation
--   event_verifications    third-party verification statements for events

ALTER TABLE offset_purchases ADD COLUMN IF NOT EXISTS reserved_until TIMESTAMP WITH TIME ZONE;
ALTER TABLE offset_purchases ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'ZAR';
ALTER TABLE offset_purchases ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_offset_purchases_payment_ref ON offset_purchases(payment_reference) WHERE payment_reference IS NOT NULL;

CREATE TABLE IF NOT EXISTS iso20121_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    event_id UUID REFERENCES events(id) ON DELETE SET NULL,
    kind VARCHAR(30) NOT NULL CHECK (kind IN ('policy', 'issue', 'stakeholder', 'objective', 'evidence', 'audit', 'review', 'lesson', 'legacy')),
    title VARCHAR(300) NOT NULL,
    details TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'done', 'not_applicable')),
    owner VARCHAR(200),
    due_date DATE,
    evidence_url TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_iso_records_org ON iso20121_records(organization_id, kind);

CREATE TABLE IF NOT EXISTS event_verifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    footprint_id UUID REFERENCES event_footprints(id) ON DELETE SET NULL,
    verifier_name VARCHAR(255) NOT NULL,
    standard VARCHAR(255) NOT NULL,
    assurance_level VARCHAR(20) NOT NULL CHECK (assurance_level IN ('limited', 'reasonable')),
    statement_url TEXT NOT NULL,
    verified_on DATE NOT NULL,
    recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_event_verifications_event ON event_verifications(event_id);
