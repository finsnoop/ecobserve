import { describe, it, expect, vi } from 'vitest';

const clientQuery = vi.fn();
vi.mock('../src/config/database', () => ({
  query: vi.fn(async (sql: string) => (sql.includes('carbon_price_schedule')
    ? [{ region: 'za', year: 2026, rate_per_tonne: '308.00', currency: 'ZAR', source_url: 'https://treasury' }]
    : [])),
  transaction: vi.fn(async (fn: any) => fn({ query: clientQuery })),
  pool: {},
}));

import { purchaseOffset } from '../src/services/carbon-offset.service';
import { calculateTaxIncentives } from '../src/services/tax-incentive.service';
import { gridFactor } from '../src/shared/factors';

describe('offset purchase validation', () => {
  const base = { eventId: 'e', organizationId: 'o', offsetId: 1, totalCostZar: 0 };
  it.each([0, -5, Number.NaN, 1.23456])('rejects tonsPurchased = %s', async (t) => {
    await expect(purchaseOffset({ ...base, tonsPurchased: t })).rejects.toThrow(/positive number/);
  });
  it('refuses when stock is insufficient (atomic conditional update returns no row)', async () => {
    clientQuery.mockResolvedValueOnce({ rows: [] });
    await expect(purchaseOffset({ ...base, tonsPurchased: 2 })).rejects.toThrow(/enough credits/);
  });
  it('records a pending (unpaid) purchase priced from the database', async () => {
    clientQuery.mockResolvedValueOnce({ rows: [{ price_per_ton_zar: '200' }] }).mockResolvedValueOnce({ rows: [{ id: 7 }] });
    await expect(purchaseOffset({ ...base, tonsPurchased: 2.5 })).resolves.toBe(7);
    const insert = clientQuery.mock.calls.at(-1)!;
    expect(insert[0]).toContain("'pending'");
    expect(insert[1][4]).toBe(500);
  });
});

describe('SA tax incentive estimate', () => {
  it('reports tax savings as deductions x 27%, and the carbon price separately', async () => {
    const r = await calculateTaxIncentives({ eventId: 'e', organizationId: 'o', carbonReductionKg: 9500, investmentAmountZar: 100000 });
    const za = gridFactor('ZA').value; // 0.699 kg/kWh (factor set 2026.2)
    const deduction12l = (9500 / za) * 0.95;
    expect(r.section12lDeduction).toBeCloseTo(deduction12l, 2);
    expect(r.breakdown.section12lTaxSaving).toBeCloseTo(deduction12l * 0.27, 2);
    // 30% of R100k = R30k renewable x 50% = R15k allowance -> R4,050 tax saved
    expect(r.breakdown.section12bTaxSaving).toBeCloseTo(4050);
    expect(r.totalTaxBenefit).toBeCloseTo(deduction12l * 0.27 + 4050, 2);
    // 9.5 t x R308 = R2,926, not added to the tax total
    expect(r.breakdown.carbonTaxSavings).toBeCloseTo(2926);
    expect(r.breakdown.carbonPricePerTonne).toBe(308);
  });
});
