-- Migration 019: Methodology v2 (production plan Phase 1 / P2-01 / P2-02)
--   event_footprints          detailed calculations (estimate / plan / measure), with factor-set version
--   travel_surveys            public attendee travel survey link per event
--   travel_survey_responses   one row per attendee response (or imported row)
--   supplier_data_requests    secure links for venues/caterers/AV to submit primary data

CREATE TABLE IF NOT EXISTS event_footprints (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    mode VARCHAR(20) NOT NULL CHECK (mode IN ('estimate', 'plan', 'measure')),
    engine_version VARCHAR(20) NOT NULL,
    factor_set_version VARCHAR(20) NOT NULL,
    inputs JSONB NOT NULL,
    results JSONB NOT NULL,
    total_kg DECIMAL(14, 2) NOT NULL,
    per_attendee_kg DECIMAL(12, 3),
    data_quality_score INTEGER,
    coverage_measured INTEGER,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_event_footprints_event ON event_footprints(event_id, mode, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_event_footprints_org ON event_footprints(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS travel_surveys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL UNIQUE REFERENCES events(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    token VARCHAR(64) NOT NULL UNIQUE,
    is_open BOOLEAN NOT NULL DEFAULT true,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS travel_survey_responses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    survey_id UUID NOT NULL REFERENCES travel_surveys(id) ON DELETE CASCADE,
    group_type VARCHAR(10) NOT NULL DEFAULT 'attendee' CHECK (group_type IN ('attendee', 'staff')),
    travel_mode VARCHAR(40) NOT NULL,
    one_way_km DECIMAL(10, 1) NOT NULL CHECK (one_way_km >= 0 AND one_way_km <= 25000),
    return_trip BOOLEAN NOT NULL DEFAULT true,
    car_occupancy DECIMAL(4, 1),
    hotel_nights INTEGER NOT NULL DEFAULT 0 CHECK (hotel_nights >= 0 AND hotel_nights <= 60),
    hotel_country VARCHAR(5),
    source VARCHAR(10) NOT NULL DEFAULT 'survey' CHECK (source IN ('survey', 'import')),
    -- No names, emails or IP addresses: responses are anonymous by design.
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_travel_survey_responses_survey ON travel_survey_responses(survey_id);

CREATE TABLE IF NOT EXISTS supplier_data_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    token VARCHAR(64) NOT NULL UNIQUE,
    supplier_name VARCHAR(255) NOT NULL,
    supplier_type VARCHAR(30) NOT NULL CHECK (supplier_type IN ('venue', 'caterer', 'production', 'logistics', 'waste', 'other')),
    message TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'submitted', 'cancelled')),
    response JSONB,
    submitted_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (CURRENT_TIMESTAMP + INTERVAL '60 days'),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_supplier_requests_event ON supplier_data_requests(event_id);

-- Event country for grid and hotel factors (ISO alpha-2)
ALTER TABLE events ADD COLUMN IF NOT EXISTS country_code VARCHAR(5);
