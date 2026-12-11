import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/config/database', () => ({
  query: vi.fn(async (sql: string) => (sql.includes('carbon_price_schedule')
    ? [{ region: 'za', year: 2026, rate_per_tonne: '308.00', currency: 'ZAR', source_url: 'https://treasury' }]
    : [])),
  pool: {},
}));

import { calculateTaxIncentives } from '../src/services/tax-incentive.service';
import { gridFactor } from '../src/shared/factors';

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
