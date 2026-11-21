import { query } from '../config/database';
import { logger } from '../utils/logger';

/**
 * Public platform statistics, computed from real data only.
 *
 * There are deliberately no manual overrides and no derived "equivalents" (such as trees
 * planted): every number shown publicly must be a count from the database. The frontend
 * shows these figures only once `meetsPublicThreshold` is true.
 */
export interface PlatformStatistics {
  /** Events with at least one saved calculation (quick estimate or detailed). */
  eventsMeasured: number;
  /** Organisations with at least one measured event. */
  organisations: number;
  /** Sum of the latest saved footprint per event, kg CO2e (measured, not "offset" or "reduced"). */
  co2MeasuredKg: number;
  /** Distinct event countries recorded. */
  countries: number;
  /** Measured events created in the current calendar month. */
  eventsThisMonth: number;
  /** Minimum number of measured events before figures are shown publicly. */
  publicThreshold: number;
  meetsPublicThreshold: boolean;
  generatedAt: string;
}

export const PUBLIC_THRESHOLD = parseInt(process.env.PUBLIC_STATS_MIN_EVENTS || '25', 10);

export async function getPlatformStatistics(): Promise<PlatformStatistics> {
  const empty: PlatformStatistics = {
    eventsMeasured: 0, organisations: 0, co2MeasuredKg: 0, countries: 0, eventsThisMonth: 0,
    publicThreshold: PUBLIC_THRESHOLD, meetsPublicThreshold: false, generatedAt: new Date().toISOString(),
  };
  try {
    const rows = await query<any>(`
      WITH latest_v2 AS (
        SELECT DISTINCT ON (event_id) event_id, total_kg
          FROM event_footprints ORDER BY event_id, created_at DESC
      ),
      per_event AS (
        SELECT e.id, e.organization_id, e.country_code, e.created_at,
               COALESCE(v2.total_kg, ecd.carbon_kg) AS kg
          FROM events e
          LEFT JOIN latest_v2 v2 ON v2.event_id = e.id
          LEFT JOIN event_carbon_data ecd ON ecd.event_id = e.id
         WHERE (v2.total_kg IS NOT NULL OR ecd.carbon_kg IS NOT NULL)
      )
      SELECT COUNT(*)::int AS events,
             COUNT(DISTINCT organization_id)::int AS orgs,
             COALESCE(SUM(kg), 0)::float AS kg,
             COUNT(DISTINCT country_code)::int AS countries,
             COUNT(*) FILTER (WHERE created_at >= date_trunc('month', NOW()))::int AS this_month
        FROM per_event`);
    const r = rows[0];
    return {
      ...empty,
      eventsMeasured: r.events,
      organisations: r.orgs,
      co2MeasuredKg: Math.round(r.kg),
      countries: r.countries,
      eventsThisMonth: r.this_month,
      meetsPublicThreshold: r.events >= PUBLIC_THRESHOLD,
    };
  } catch (error) {
    logger.error('Failed to get platform statistics:', error);
    return empty;
  }
}
