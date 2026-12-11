import { query } from '../config/database';
import { logger } from '../utils/logger';

export interface CarbonPrice {
  region: string;
  year: number;
  ratePerTonne: number;
  currency: string;
  sourceUrl: string;
}

/**
 * Carbon price for a region in a given year, from carbon_price_schedule (migration 018).
 * Uses the latest year on or before the requested year, so a missing future year falls back
 * to the most recent published rate rather than to a hard-coded constant.
 */
export async function getCarbonPrice(region: string, year = new Date().getFullYear()): Promise<CarbonPrice | null> {
  try {
    const rows = await query<any>(
      `SELECT region, year, rate_per_tonne, currency, source_url
         FROM carbon_price_schedule
        WHERE region = $1 AND year <= $2
        ORDER BY year DESC LIMIT 1`,
      [region.toLowerCase(), year]
    );
    if (!rows.length) return null;
    const r = rows[0];
    return { region: r.region, year: r.year, ratePerTonne: Number(r.rate_per_tonne), currency: r.currency, sourceUrl: r.source_url };
  } catch (error) {
    logger.error('Failed to read carbon price schedule:', error);
    return null;
  }
}
