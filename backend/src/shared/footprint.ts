/**
 * Quick-estimate footprint (v1) and green score. The single implementation used by both
 * the backend and the frontend (imported there as '@shared/footprint').
 *
 * Must stay free of Node- and browser-specific imports.
 *
 * The server recomputes results from stored inputs, so scores saved to the database and
 * printed on certificates cannot be supplied by a client. Factors are documented in
 * CALCULATOR_METHODOLOGY.md. The detailed engine (plan/measure modes) is in footprint-v2.ts.
 */

export interface FootprintInputs {
  venue: { type: string; size: string; duration: number; energySource: string };
  fnb: { guests: number; mealType: string; beverages: string; catering?: string };
  transport: { attendees: number; avgDistance: number; transportMode: string; shuttleService: boolean };
  materials: { printedMaterials: string; decorations: string; swagBags: boolean; digitalAlternatives: boolean };
}

export interface FootprintResult {
  carbonKg: number;
  waterLiters: number;
  wasteKg: number;
  greenScore: number;
  attendees: number;
  breakdown: { venue: number; fnb: number; transport: number; materials: number };
}

const venueFactors: Record<string, number> = { indoor: 150, outdoor: 50, hybrid: 100, virtual: 10 };
const sizeFactors: Record<string, number> = { small: 0.5, medium: 1, large: 2, 'extra-large': 3.5 };
const energyFactors: Record<string, number> = { grid: 1, renewable: 0.15, hybrid_energy: 0.5, solar: 0.1 };
const mealFactors: Record<string, number> = { vegan: 1.5, vegetarian: 2.5, mixed: 4.5, meat_heavy: 7 };
const beverageFactors: Record<string, number> = { water_only: 0.2, standard: 1.5, premium: 3, alcohol_heavy: 5 };
const transportFactors: Record<string, number> = { public: 0.05, mixed: 0.15, car: 0.21, flight: 0.255 };
const materialFactors: Record<string, number> = { none: 0, minimal: 5, standard: 15, premium: 30 };
const decorFactors: Record<string, number> = { none: 0, minimal: 10, standard: 30, elaborate: 60 };

/**
 * EcobServe reference bands, kg CO2e per attendee. Set by EcobServe for scoring; NOT a published
 * industry dataset (no source supports an industry attribution). Labelled as such everywhere.
 * Comparisons switch to platform medians once enough events exist (services/benchmark.service.ts).
 */
export const SCORE_BENCHMARKS = {
  conference: { label: 'Indoor conference', bestInClass: 30, average: 53.75, poor: 100 },
  festival: { label: 'Outdoor event', bestInClass: 20, average: 40, poor: 80 },
  virtual: { label: 'Virtual event', bestInClass: 0.5, average: 1.25, poor: 5 },
} as const;

export function benchmarkForVenue(venueType: string) {
  if (venueType === 'virtual') return SCORE_BENCHMARKS.virtual;
  if (venueType === 'outdoor') return SCORE_BENCHMARKS.festival;
  return SCORE_BENCHMARKS.conference;
}

export function computeGreenScore(totalCO2Kg: number, attendees: number, venueType: string): number {
  const perAttendee = Math.max(0, totalCO2Kg) / Math.max(attendees, 1);
  const { bestInClass: b, average: a, poor: p } = benchmarkForVenue(venueType);
  let score: number;
  if (perAttendee <= b) score = 100 - 10 * (perAttendee / b);
  else if (perAttendee <= a) score = 90 - 30 * ((perAttendee - b) / (a - b));
  else if (perAttendee <= p) score = 60 - 40 * ((perAttendee - a) / (p - a));
  else score = 20 * (p / perAttendee);
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function getScoreTier(score: number): { name: 'Platinum' | 'Gold' | 'Silver' | 'Bronze'; summary: string } {
  if (score >= 90) return { name: 'Platinum', summary: 'At or below the EcobServe reference low value for this type of event' };
  if (score >= 75) return { name: 'Gold', summary: 'Well below the EcobServe reference typical value' };
  if (score >= 60) return { name: 'Silver', summary: 'At or below the EcobServe reference typical value' };
  return { name: 'Bronze', summary: 'Above the EcobServe reference typical value, with clear room to improve' };
}

/** Factor lookup that keeps legitimate zeros (e.g. "none" = 0); `map[k] || d` turned 0 into d. */
const pick = (map: Record<string, number>, key: string | undefined, fallback: number): number =>
  key !== undefined && Object.prototype.hasOwnProperty.call(map, key) ? map[key] : fallback;

const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

export function calculateFootprint(inputs: FootprintInputs): FootprintResult {
  const guests = num(inputs.fnb.guests);
  const travellers = num(inputs.transport.attendees);

  const venueCO2 = pick(venueFactors, inputs.venue.type, 100) * pick(sizeFactors, inputs.venue.size, 1) *
    num(inputs.venue.duration, 1) * pick(energyFactors, inputs.venue.energySource, 1);
  const fnbCO2 = guests * (pick(mealFactors, inputs.fnb.mealType, 4) + pick(beverageFactors, inputs.fnb.beverages, 1.5));
  const transportCO2 = travellers * num(inputs.transport.avgDistance) *
    pick(transportFactors, inputs.transport.transportMode, 0.15) * (inputs.transport.shuttleService ? 0.6 : 1);
  const materialsCO2 = Math.max(0,
    pick(materialFactors, inputs.materials.printedMaterials, 15) * (guests / 10) +
    pick(decorFactors, inputs.materials.decorations, 30) +
    (inputs.materials.swagBags ? guests * 2 : 0) -
    (inputs.materials.digitalAlternatives ? guests * 0.5 : 0));

  const totalCO2 = venueCO2 + fnbCO2 + transportCO2 + materialsCO2;
  const waterLiters = guests * 80 + venueCO2 * 2 + materialsCO2 * 5;
  const wasteKg = guests * 1.5 + (inputs.materials.swagBags ? guests * 0.3 : 0) +
    pick(decorFactors, inputs.materials.decorations, 30) * 0.5;
  const attendees = Math.max(guests, travellers, 1);

  return {
    carbonKg: Math.round(totalCO2),
    waterLiters: Math.round(waterLiters),
    wasteKg: Math.round(wasteKg),
    greenScore: computeGreenScore(totalCO2, attendees, inputs.venue.type),
    attendees,
    breakdown: {
      venue: Math.round(venueCO2),
      fnb: Math.round(fnbCO2),
      transport: Math.round(transportCO2),
      materials: Math.round(materialsCO2),
    },
  };
}
