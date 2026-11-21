import { describe, it, expect } from 'vitest';
import { calculateFootprint, computeGreenScore, getScoreTier } from '../src/shared/footprint';

// Golden values: any change to a factor or formula must update these deliberately
// (and the methodology document's revision history).
const base = {
  venue: { type: 'indoor', size: 'medium', duration: 1, energySource: 'grid' },
  fnb: { guests: 100, mealType: 'mixed', beverages: 'standard' },
  transport: { attendees: 100, avgDistance: 25, transportMode: 'mixed', shuttleService: false },
  materials: { printedMaterials: 'standard', decorations: 'standard', swagBags: true, digitalAlternatives: false },
};

describe('v1 quick estimate', () => {
  it('default 100-person conference (hand-checked: 150 + 600 + 375 + 380)', () => {
    const r = calculateFootprint(base);
    expect(r.breakdown).toEqual({ venue: 150, fnb: 600, transport: 375, materials: 380 });
    expect(r.carbonKg).toBe(1505);
    expect(r.waterLiters).toBe(10200);
    expect(r.wasteKg).toBe(195);
    expect(r.greenScore).toBe(95);
  });

  it('virtual event with no materials', () => {
    const r = calculateFootprint({
      venue: { type: 'virtual', size: 'small', duration: 1, energySource: 'renewable' },
      fnb: { guests: 0, mealType: 'vegan', beverages: 'water_only' },
      transport: { attendees: 200, avgDistance: 0, transportMode: 'public', shuttleService: false },
      materials: { printedMaterials: 'none', decorations: 'none', swagBags: false, digitalAlternatives: true },
    });
    expect(r.carbonKg).toBe(1);
    expect(r.breakdown.materials).toBe(0);
    expect(r.greenScore).toBe(100);
  });

  it('"none" options count as zero, not as the default (regression)', () => {
    const r = calculateFootprint({ ...base, materials: { printedMaterials: 'none', decorations: 'none', swagBags: false, digitalAlternatives: false } });
    expect(r.breakdown.materials).toBe(0);
  });

  it('large outdoor festival', () => {
    const r = calculateFootprint({
      venue: { type: 'outdoor', size: 'extra-large', duration: 3, energySource: 'hybrid_energy' },
      fnb: { guests: 5000, mealType: 'vegetarian', beverages: 'alcohol_heavy' },
      transport: { attendees: 5000, avgDistance: 40, transportMode: 'car', shuttleService: true },
      materials: { printedMaterials: 'minimal', decorations: 'elaborate', swagBags: false, digitalAlternatives: true },
    });
    expect(r.carbonKg).toBe(63023);
    expect(r.breakdown).toEqual({ venue: 263, fnb: 37500, transport: 25200, materials: 60 });
    expect(r.greenScore).toBe(94);
  });

  it('flight-heavy conference scores Bronze', () => {
    const r = calculateFootprint({
      venue: { type: 'indoor', size: 'large', duration: 2, energySource: 'grid' },
      fnb: { guests: 800, mealType: 'meat_heavy', beverages: 'premium' },
      transport: { attendees: 800, avgDistance: 900, transportMode: 'flight', shuttleService: false },
      materials: { printedMaterials: 'premium', decorations: 'standard', swagBags: true, digitalAlternatives: false },
    });
    expect(r.carbonKg).toBe(196230);
    expect(r.greenScore).toBe(8);
    expect(getScoreTier(r.greenScore).name).toBe('Bronze');
  });

  it('rejects negative and non-numeric inputs instead of producing negative emissions', () => {
    const r = calculateFootprint({ ...base, fnb: { ...base.fnb, guests: -50 as any }, transport: { ...base.transport, avgDistance: 'abc' as any } });
    expect(r.carbonKg).toBeGreaterThanOrEqual(0);
    expect(r.breakdown.transport).toBe(0);
  });
});

describe('green score', () => {
  it('anchors to benchmarks: best-in-class = 90, average = 60', () => {
    expect(computeGreenScore(30 * 100, 100, 'indoor')).toBe(90);
    expect(computeGreenScore(53.75 * 100, 100, 'indoor')).toBe(60);
    expect(computeGreenScore(0, 100, 'indoor')).toBe(100);
  });
  it('tiers', () => {
    expect(getScoreTier(90).name).toBe('Platinum');
    expect(getScoreTier(75).name).toBe('Gold');
    expect(getScoreTier(60).name).toBe('Silver');
    expect(getScoreTier(59).name).toBe('Bronze');
  });
});
