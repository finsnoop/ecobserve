import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/config/database', () => ({
  query: vi.fn(async (sql: string) => (sql.includes('carbon_price_schedule')
    ? [{ region: 'za', year: 2026, rate_per_tonne: '308.00', currency: 'ZAR', source_url: 'https://treasury' }]
    : [])),
  pool: {},
}));

import { calculateTaxIncentives } from '../src/services/tax-incentive.service';

describe('SA tax incentive estimate', () => {
  it('uses only the figures entered: 12L on kWh saved, 12B at the statutory first-year rate, carbon price separately', async () => {
    const r = await calculateTaxIncentives({ eventId: 'e', organizationId: 'o', kWhSaved: 10000, renewableInvestmentZar: 100000, carbonReductionKg: 9500 });
    // 10,000 kWh x R0.95 = R9,500 deduction -> R2,565 tax saved
    expect(r.section12lDeduction).toBeCloseTo(9500, 2);
    expect(r.breakdown.section12lTaxSaving).toBeCloseTo(2565, 2);
    // Other renewable assets: 50% in year one -> R50k allowance -> R13,500 tax saved
    expect(r.section12bAllowance).toBeCloseTo(50000);
    expect(r.breakdown.section12bTaxSaving).toBeCloseTo(13500);
    expect(r.totalTaxBenefit).toBeCloseTo(2565 + 13500, 2);
    // 9.5 t x R308 = R2,926, not added to the tax total
    expect(r.breakdown.carbonTaxSavings).toBeCloseTo(2926);
    expect(r.breakdown.carbonPricePerTonne).toBe(308);
    expect(r.assumptions.join(' ')).not.toMatch(/30% of the investment/);
  });

  it('solar PV up to 1 MW gets the 100% first-year allowance', async () => {
    const r = await calculateTaxIncentives({ eventId: 'e', organizationId: 'o', renewableInvestmentZar: 100000, solarPvUpTo1MW: true });
    expect(r.section12bAllowance).toBeCloseTo(100000);
  });

  it('nothing entered gives zero, not an inferred figure', async () => {
    const r = await calculateTaxIncentives({ eventId: 'e', organizationId: 'o' });
    expect(r.totalTaxBenefit).toBe(0);
    expect(r.breakdown.carbonTaxSavings).toBe(0);
  });
});
