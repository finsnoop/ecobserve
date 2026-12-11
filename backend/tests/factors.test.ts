import { describe, it, expect } from 'vitest';
import { FACTOR_SET } from '../src/shared/factors';

/** OPS-01: every published factor must carry a source and a year, and the set must be reviewed. */
describe('emission factor library', () => {
  const groups = ['grid', 'fuel', 'travel', 'hotel', 'meal', 'material', 'freight', 'waste'] as const;
  const all = [
    ...groups.flatMap((g) => Object.entries(FACTOR_SET[g] as Record<string, any>).map(([k, f]) => [`${g}.${k}`, f] as const)),
    ['water', FACTOR_SET.water] as const, ['streaming', FACTOR_SET.streaming] as const,
  ];

  it('is a reviewed set', () => {
    expect(FACTOR_SET.reviewed).toBe(true);
    expect(FACTOR_SET.reviewedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it.each(all)('%s has a value, unit, source and year', (_key, f: any) => {
    expect(Number.isFinite(f.value) && f.value >= 0).toBe(true);
    expect(f.unit).toBeTruthy();
    expect(String(f.source).length).toBeGreaterThan(5);
    expect(f.year).toBeGreaterThanOrEqual(2021);
  });

  it('covers every African country', () => {
    const african = 'DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW'.split(' ');
    const missing = african.filter((c) => !FACTOR_SET.grid[c]);
    expect(missing).toEqual([]);
  });

  it('flights carry both with- and without-RF values', () => {
    for (const [k, f] of Object.entries(FACTOR_SET.travel)) {
      if (k.startsWith('flight_')) expect((f as any).valueWithoutRF).toBeLessThan(f.value);
    }
  });
});
