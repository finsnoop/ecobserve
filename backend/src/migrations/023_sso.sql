-- Migration 023: single sign-on with OpenID Connect (production plan P2-09)
--   organization_sso        one OIDC connection per organisation (client secret encrypted at rest)
--   organization_domains    email domains an organisation has proven it owns (DNS TXT record)

CREATE TABLE IF NOT EXISTS organization_sso (
    organization_id UUID PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
    issuer_url TEXT NOT NULL,
    client_id TEXT NOT NULL,
    client_secret_enc TEXT NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT false,
    enforce_sso BOOLEAN NOT NULL DEFAULT false,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS organization_domains (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    domain VARCHAR(253) NOT NULL,
    verification_token VARCHAR(64) NOT NULL,
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (organization_id, domain)
);
-- A verified domain can belong to one organisation only.
CREATE UNIQUE INDEX IF NOT EXISTS idx_org_domains_verified ON organization_domains(domain) WHERE verified_at IS NOT NULL;
