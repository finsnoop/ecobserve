-- Migration 026: plan feature wording matches what is built and which plan includes it
-- (buyer review S5, S6, S7). Wording only: no limits, prices or access rules change.

UPDATE subscription_plans SET features = '[
  "Everything in Explorer",
  "6 event calculations per year",
  "Cost & Savings Calculator with ROI",
  "Save & manage events (My Events)",
  "AI-assisted recommendations (labelled as suggestions)",
  "Green Score Card certificates",
  "Detailed measurement, attendee travel survey and bid pack PDF",
  "Eventbrite and CSV import of attendee travel",
  "Tax Incentive Calculator (SA)",
  "Sustainable supplier directory",
  "Benchmark Comparison",
  "Priority email support"
]'::jsonb, updated_at = CURRENT_TIMESTAMP WHERE code = 'planner';

UPDATE subscription_plans SET features = '[
  "Everything in Planner",
  "Impact Dashboard with visual analytics",
  "Benchmarking against EcobServe events (once 10 are measured)",
  "Portfolio sustainability tracking",
  "UN SDG alignment reporting",
  "Unlimited team members",
  "AI-assisted executive reports",
  "Client workspaces and read-only share links",
  "Reporting pack (Excel) and client report (PDF)",
  "ISO 20121 workspace and evidence pack",
  "Data export (CSV, Excel)",
  "Priority support",
  "Activity (audit) log"
]'::jsonb, updated_at = CURRENT_TIMESTAMP WHERE code = 'impact_leader';
