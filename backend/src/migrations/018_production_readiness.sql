-- Migration 018: Production readiness
-- Closes gaps listed in production/PRODUCTION_GAP_CLOSURE_PLAN.md:
--   P0-04 plan features match what is built
--   P0-07/P0-08 offset registry fields, supplier certification evidence
--   P0-09 carbon price schedule (no hard-coded carbon tax)
--   P0-15 account deletion marker
--   P2-08 API keys

-- ---------------------------------------------------------------
-- P0-04: plan features shown on the Pricing page
-- ---------------------------------------------------------------
UPDATE subscription_plans SET features = '[
  "Pre-Assessment Wizard",
  "Event Footprint Calculator (1 event/month)",
  "Basic carbon, water, waste calculations",
  "Simple sustainability score",
  "View calculation results"
]'::jsonb, updated_at = CURRENT_TIMESTAMP WHERE code = 'explorer';

UPDATE subscription_plans SET features = '[
  "Everything in Explorer",
  "6 event calculations per year",
  "Cost & Savings Calculator with ROI",
  "Save & manage events (My Events)",
  "Smart AI-powered recommendations",
  "Green Score Card certificates",
  "Tax Incentive Calculator (SA)",
  "Carbon offset partners (coming soon)",
  "Sustainable supplier directory",
  "Benchmark Comparison",
  "Priority email support"
]'::jsonb, updated_at = CURRENT_TIMESTAMP WHERE code = 'planner';

UPDATE subscription_plans SET features = '[
  "Everything in Planner",
  "Impact Dashboard with visual analytics",
  "Industry benchmarking",
  "Portfolio sustainability tracking",
  "UN SDG alignment reporting",
  "Unlimited team members",
  "AI-assisted executive reports",
  "Data export (CSV, Excel)",
  "Priority support",
  "Activity (audit) log"
]'::jsonb, updated_at = CURRENT_TIMESTAMP WHERE code = 'impact_leader';

UPDATE subscription_plans SET features = '[
  "Everything in Impact Leader",
  "REST API access with API keys",
  "Dedicated onboarding & training",
  "Custom feature development",
  "Uptime SLA available by contract",
  "Quarterly business reviews",
  "Contact for pricing"
]'::jsonb, updated_at = CURRENT_TIMESTAMP WHERE code = 'enterprise';

-- ---------------------------------------------------------------
-- P0-09: carbon price schedule
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS carbon_price_schedule (
    id SERIAL PRIMARY KEY,
    region VARCHAR(10) NOT NULL,
    year INTEGER NOT NULL,
    rate_per_tonne DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    source_url TEXT NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (region, year)
);

INSERT INTO carbon_price_schedule (region, year, rate_per_tonne, currency, source_url, notes) VALUES
  ('za', 2024, 190.00, 'ZAR', 'https://www.treasury.gov.za/documents/national%20budget/2024/', 'Carbon Tax Act headline rate'),
  ('za', 2025, 236.00, 'ZAR', 'https://www.treasury.gov.za/documents/national%20budget/2025/', 'Carbon Tax Act headline rate'),
  ('za', 2026, 308.00, 'ZAR', 'https://www.treasury.gov.za/documents/national%20budget/2026/', 'Headline rate from 1 Jan 2026 (Budget 2026). Confirm against SARS before relying on it.')
ON CONFLICT (region, year) DO NOTHING;

-- ---------------------------------------------------------------
-- P0-08 / P2-10: supplier certifications need evidence
-- ---------------------------------------------------------------
ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS certification_evidence_url TEXT;
ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS is_listed BOOLEAN DEFAULT true;

-- Nothing counts as verified without evidence on file.
UPDATE suppliers SET is_verified = false
 WHERE certification_evidence_url IS NULL;

-- The original seed list contained illustrative businesses, not real vetted suppliers.
UPDATE suppliers SET is_listed = false
 WHERE name IN ('The Green Venue', 'Eco Conference Center', 'Plant-Based Catering Co',
                'Sustainable Events Catering', 'Green Fleet Shuttles');

-- ---------------------------------------------------------------
-- P0-07: offsets need a registry record before they can be sold
-- ---------------------------------------------------------------
ALTER TABLE carbon_offsets ADD COLUMN IF NOT EXISTS registry VARCHAR(50);
ALTER TABLE carbon_offsets ADD COLUMN IF NOT EXISTS registry_project_id VARCHAR(100);
ALTER TABLE carbon_offsets ADD COLUMN IF NOT EXISTS registry_url TEXT;

-- Projects without a registry record are illustrative and must not be offered.
UPDATE carbon_offsets SET is_active = false WHERE registry_project_id IS NULL;

ALTER TABLE offset_purchases ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(100);
ALTER TABLE offset_purchases ADD COLUMN IF NOT EXISTS paid_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE offset_purchases ADD COLUMN IF NOT EXISTS retired_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE offset_purchases ADD COLUMN IF NOT EXISTS registry_retirement_serial VARCHAR(255);
ALTER TABLE offset_purchases ADD COLUMN IF NOT EXISTS registry_retirement_url TEXT;
ALTER TABLE offset_purchases ALTER COLUMN tons_purchased TYPE DECIMAL(12, 3);

-- ---------------------------------------------------------------
-- P0-15: account deletion
-- ---------------------------------------------------------------
ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

-- ---------------------------------------------------------------
-- P2-08: API keys (only a SHA-256 hash of the key is stored)
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS api_keys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    name VARCHAR(100) NOT NULL,
    key_prefix VARCHAR(20) NOT NULL,
    key_hash VARCHAR(64) NOT NULL UNIQUE,
    scopes TEXT[] NOT NULL DEFAULT ARRAY['events:read', 'events:write'],
    last_used_at TIMESTAMP WITH TIME ZONE,
    revoked_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_api_keys_org ON api_keys(organization_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_org_created ON audit_logs(organization_id, created_at DESC);

-- ---------------------------------------------------------------
-- P2-10: incentives must cite a source and be re-checked
-- ---------------------------------------------------------------
ALTER TABLE tax_incentives ADD COLUMN IF NOT EXISTS source_url TEXT;
ALTER TABLE tax_incentives ADD COLUMN IF NOT EXISTS last_checked_at DATE;

-- The original seed rows were illustrative and had no source; hide them until each is
-- replaced by a real programme with a source_url and last_checked_at date.
UPDATE tax_incentives SET is_active = false WHERE source_url IS NULL;

-- P0-09: keep regional cost factors in line with the 2026 SA carbon tax rate
UPDATE regional_cost_factors SET carbon_price_per_kg = 0.308 WHERE region_code = 'za';
