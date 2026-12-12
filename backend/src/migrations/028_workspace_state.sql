-- Workspace in progress (inputs, journey steps, cost figures), saved on the server per user and
-- organisation instead of in the browser. Replaces localStorage so work follows the user across
-- devices and is covered by tenancy, RBAC, data export and account deletion.
CREATE TABLE IF NOT EXISTS workspace_state (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    state JSONB NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, organization_id)
);
