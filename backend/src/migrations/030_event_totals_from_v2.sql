-- Migration 030: the event totals used by the impact dashboard, reports and assistant come
-- from the sourced engine (event_footprints, methodology v2) only.
-- Before this, events.total_carbon and the category columns were copied from the retired
-- quick estimate (event_carbon_data), whose factors had no published source.

DROP TRIGGER IF EXISTS trigger_update_event_carbon_totals ON event_carbon_data;
DROP FUNCTION IF EXISTS update_event_carbon_totals();

-- Latest footprint for an event: Measure first, then Plan, then Estimate; newest within a mode.
CREATE OR REPLACE FUNCTION sync_event_totals_from_footprints(p_event_id UUID)
RETURNS VOID AS $$
DECLARE
  fp RECORD;
BEGIN
  SELECT f.total_kg, f.results, (f.inputs -> 'event' ->> 'attendees') AS attendees
    INTO fp
    FROM event_footprints f
   WHERE f.event_id = p_event_id
   ORDER BY CASE f.mode WHEN 'measure' THEN 0 WHEN 'plan' THEN 1 ELSE 2 END, f.created_at DESC
   LIMIT 1;

  IF NOT FOUND THEN
    UPDATE events SET total_carbon = 0, venue_carbon = 0, catering_carbon = 0, travel_carbon = 0, waste_carbon = 0
     WHERE id = p_event_id;
    RETURN;
  END IF;

  UPDATE events SET
    total_carbon    = fp.total_kg,
    venue_carbon    = COALESCE((fp.results -> 'categories' -> 'energy' ->> 'kg')::numeric, 0),
    catering_carbon = COALESCE((fp.results -> 'categories' -> 'catering' ->> 'kg')::numeric, 0),
    travel_carbon   = COALESCE((fp.results -> 'categories' -> 'travel' ->> 'kg')::numeric, 0)
                    + COALESCE((fp.results -> 'categories' -> 'accommodation' ->> 'kg')::numeric, 0),
    waste_carbon    = COALESCE((fp.results -> 'categories' -> 'waste' ->> 'kg')::numeric, 0),
    attendees       = COALESCE(NULLIF(fp.attendees, '')::numeric::int, attendees),
    updated_at      = CURRENT_TIMESTAMP
   WHERE id = p_event_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION trg_event_footprints_sync()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM sync_event_totals_from_footprints(COALESCE(NEW.event_id, OLD.event_id));
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_event_footprints_sync ON event_footprints;
CREATE TRIGGER trigger_event_footprints_sync
AFTER INSERT OR UPDATE OR DELETE ON event_footprints
FOR EACH ROW EXECUTE FUNCTION trg_event_footprints_sync();

-- Backfill every event: v2 totals where they exist, zero (not measured) otherwise.
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT id FROM events LOOP
    PERFORM sync_event_totals_from_footprints(r.id);
  END LOOP;
END $$;
