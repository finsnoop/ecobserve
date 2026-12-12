import { query } from '../config/database';
import { logger } from '../utils/logger';
import { getCache, setCache } from '../config/redis';

/**
 * Benchmarks (production plan P3-04).
 *
 * Benchmarks come only from real platform data: the median and quartiles of kg CO2e per
 * attendee across EcobServe events of the same type, using each event's latest calculation
 * with the sourced engine (methodology v2), once at least MIN_SAMPLE events exist.
 * Organisations can opt out of contributing (organizations.benchmark_opt_out). Only aggregates
 * are ever returned. Below the minimum sample there is no benchmark, and the API says so:
 * no invented reference bands, percentiles or rankings.
 */
export const MIN_SAMPLE = parseInt(process.env.BENCHMARK_MIN_SAMPLE || '10', 10);

export type BenchmarkBasis = 'platform' | 'insufficient-data';

export interface Benchmark {
  basis: BenchmarkBasis;
  eventType: string;
  label: string;
  sampleSize: number;
  /** Platform median, 25th and 75th percentile of kg CO2e per attendee; null without enough data. */
  typical: number | null;
  low: number | null;
  high: number | null;
}

export function insufficientData(eventType: string | undefined, sampleSize: number): Benchmark {
  return {
    basis: 'insufficient-data', eventType: eventType || 'all', sampleSize, typical: null, low: null, high: null,
    label: `Not enough comparable events yet (${sampleSize} of the ${MIN_SAMPLE} needed)`,
  };
}

/** kg CO2e per attendee for every contributing event (latest detailed result, else quick estimate). */
/** Platform values scan every event; cache them briefly (the public table is unauthenticated). */
const PLATFORM_CACHE_SECONDS = 600;

export async function platformValues(eventType?: string): Promise<number[]> {
  const cacheKey = `benchmarks:platform:${(eventType || '*').toLowerCase()}`;
  try {
    const cached = await getCache(cacheKey);
    if (Array.isArray(cached)) return cached as number[];
  } catch { /* cache unavailable: compute */ }
  const values = await computePlatformValues(eventType);
  try { await setCache(cacheKey, values, PLATFORM_CACHE_SECONDS); } catch { /* ignore */ }
  return values;
}

async function computePlatformValues(eventType?: string): Promise<number[]> {
  try {
    const rows = await query<{ v: number }>(
      `WITH latest_v2 AS (
         SELECT DISTINCT ON (event_id) event_id, per_attendee_kg FROM event_footprints ORDER BY event_id, created_at DESC
       )
       SELECT v2.per_attendee_kg::float AS v
         FROM events e
         JOIN organizations o ON o.id = e.organization_id
         JOIN latest_v2 v2 ON v2.event_id = e.id
        WHERE COALESCE(o.benchmark_opt_out, false) = false
          AND e.deleted_at IS NULL
          AND ($1::text IS NULL OR lower(COALESCE(e.event_type, '')) = lower($1))
          AND v2.per_attendee_kg IS NOT NULL`,
      [eventType || null]
    );
    return rows.map((r) => Number(r.v)).filter((v) => Number.isFinite(v) && v >= 0).sort((a, b) => a - b);
  } catch (error) {
    logger.error('Benchmark query failed', error);
    return [];
  }
}

export function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return NaN;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/** Share of events (0–100) with HIGHER emissions per attendee than `value`. */
export function shareWorseThan(sorted: number[], value: number): number {
  if (!sorted.length) return NaN;
  return Math.round((sorted.filter((v) => v > value).length / sorted.length) * 100);
}

export async function getBenchmark(eventType?: string): Promise<Benchmark & { values?: number[] }> {
  const values = await platformValues(eventType);
  if (values.length >= MIN_SAMPLE) {
    const r = (x: number) => Math.round(x * 10) / 10;
    return {
      basis: 'platform', eventType: eventType || 'all', sampleSize: values.length, values,
      label: `Median of ${values.length} EcobServe events${eventType ? ` of type "${eventType}"` : ''} (anonymised)`,
      typical: r(quantile(values, 0.5)), low: r(quantile(values, 0.25)), high: r(quantile(values, 0.75)),
    };
  }
  return insufficientData(eventType, values.length);
}

interface BenchmarkData {
  eventType: string;
  attendees: number;
  carbonPerAttendee: number;
  waterPerAttendee?: number;
  wastePerAttendee?: number;
}

/** Compare one event with its benchmark. */
export async function compareWithBenchmarks(data: BenchmarkData) {
  const value = Number(data.carbonPerAttendee);
  if (!Number.isFinite(value) || value < 0) throw new Error('carbonPerAttendee must be a non-negative number');
  const bm = await getBenchmark(data.eventType);
  const { values, ...benchmark } = bm as Benchmark & { values?: number[] };
  if (bm.basis !== 'platform' || bm.typical == null) {
    return {
      yourEvent: { carbonPerAttendee: value },
      benchmark,
      comparison: { carbonPerformance: 'unknown' as const, carbonDifferencePct: null, betterThanPctOfEvents: null },
      recommendations: [`${bm.label}. Your result is shown without a comparison until then.`],
    };
  }
  const diffPct = bm.typical ? Math.round(((value - bm.typical) / bm.typical) * 100) : 0;
  const performance = diffPct < -10 ? 'better' : diffPct > 10 ? 'worse' : 'average';
  const against = 'the median of comparable EcobServe events';
  const recommendations: string[] = [];
  if (performance === 'worse') recommendations.push(`Emissions per attendee are ${diffPct}% above ${against}. See the reduction options for the changes that would cut your footprint most.`);
  else if (performance === 'better') recommendations.push(`Emissions per attendee are ${Math.abs(diffPct)}% below ${against}.`);
  else recommendations.push(`Emissions per attendee are close to ${against}.`);

  return {
    yourEvent: { carbonPerAttendee: value },
    benchmark,
    comparison: { carbonPerformance: performance, carbonDifferencePct: diffPct, betterThanPctOfEvents: values ? shareWorseThan(values, value) : null },
    recommendations,
  };
}

/** Public, aggregated benchmark table by event type (never per-organisation data). */
export async function publicBenchmarkTable() {
  const types = await query<{ event_type: string }>(
    `SELECT DISTINCT lower(event_type) AS event_type FROM events WHERE event_type IS NOT NULL AND event_type <> ''`
  ).catch(() => [] as { event_type: string }[]);
  const rows = [];
  for (const { event_type } of types) {
    const values = await platformValues(event_type);
    if (values.length < MIN_SAMPLE) continue;
    rows.push({
      eventType: event_type,
      sampleSize: values.length,
      medianKgPerAttendee: Math.round(quantile(values, 0.5) * 10) / 10,
      p25: Math.round(quantile(values, 0.25) * 10) / 10,
      p75: Math.round(quantile(values, 0.75) * 10) / 10,
    });
  }
  const all = await platformValues();
  return {
    minimumSample: MIN_SAMPLE,
    totalEvents: all.length,
    byEventType: rows,
    generatedAt: new Date().toISOString(),
  };
}

/** Kept for the seed script: benchmarks are now computed from real data, so nothing is seeded. */
export async function seedBenchmarks(): Promise<void> {
  logger.info('Benchmark seed skipped: benchmarks are computed from platform data only.');
}
