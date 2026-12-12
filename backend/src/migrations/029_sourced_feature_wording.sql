-- Migration 029: plan feature wording after the sourced-engine switch.
-- The pre-assessment wizard, the quick estimate and the green score were removed (they used
-- figures that had no published source). Wording only: no limits, prices or access rules change.
-- Each listed feature is renamed in place; a blank replacement removes it.

UPDATE subscription_plans p SET
  features = COALESCE((
    SELECT jsonb_agg(to_jsonb(COALESCE(m.new_text, e.item)) ORDER BY e.ord)
      FROM jsonb_array_elements_text(p.features) WITH ORDINALITY AS e(item, ord)
      LEFT JOIN (VALUES
        ('Pre-Assessment Wizard', ''),
        ('Basic carbon, water, waste calculations', 'Carbon, water and waste with published emission factors'),
        ('Simple sustainability score', 'Reduction levers calculated from your figures'),
        ('Cost & Savings Calculator with ROI', 'Cost & savings at your own carbon price and tariff'),
        ('Green Score Card certificates', 'Measured footprint certificates'),
        ('Smart AI-powered recommendations', 'AI-assisted recommendations (labelled as suggestions)'),
        ('Industry benchmarking', 'Benchmarking against EcobServe events (once 10 are measured)')
      ) AS m(old_text, new_text) ON m.old_text = e.item
     WHERE m.old_text IS NULL OR m.new_text <> ''
  ), '[]'::jsonb),
  updated_at = CURRENT_TIMESTAMP
WHERE jsonb_typeof(p.features) = 'array';
