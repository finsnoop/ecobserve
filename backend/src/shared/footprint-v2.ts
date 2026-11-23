/**
 * Detailed event footprint engine (methodology v2, production plan Phase 1).
 *
 * - Nine categories aligned with the Net Zero Carbon Events (NZCE) methodology:
 *   energy, travel, accommodation, catering, materials, freight, waste, water, digital.
 * - Three modes: estimate (pre-bid), plan (forecast with targets), measure (actuals).
 * - Every line records quantity x factor, the factor's source, and a GHG Protocol scope.
 * - A data-quality tag per category drives a data-quality score and an uncertainty range.
 * - Categories without data are reported as "not measured", never as zero.
 *
 * Shared by backend (authoritative; results saved and certified) and frontend (live preview).
 * Must stay free of Node- and browser-specific imports.
 */
import { FACTOR_SET, Factor, gridFactor, hotelFactor } from './factors';
import { computeGreenScore } from './footprint';

export const ENGINE_VERSION = '2.0';

export type Mode = 'estimate' | 'plan' | 'measure';
export type DataQuality = 'primary' | 'secondary' | 'estimate';
export type Group = 'attendee' | 'staff';

export type TravelMode =
  | 'flight_domestic' | 'flight_short_economy' | 'flight_short_business'
  | 'flight_long_economy' | 'flight_long_premium' | 'flight_long_business' | 'flight_long_first'
  | 'rail_national' | 'rail_international' | 'light_rail' | 'coach' | 'bus' | 'minibus_taxi' | 'taxi'
  | 'car_petrol' | 'car_diesel' | 'car_hybrid' | 'car_electric' | 'car_unknown' | 'motorbike' | 'walk_cycle';

export const CATEGORY_KEYS = ['energy', 'travel', 'accommodation', 'catering', 'materials', 'freight', 'waste', 'water', 'digital'] as const;
export type CategoryKey = (typeof CATEGORY_KEYS)[number];

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  energy: 'Venue energy',
  travel: 'Travel',
  accommodation: 'Accommodation',
  catering: 'Food & drink',
  materials: 'Materials, stands & merchandise',
  freight: 'Freight & logistics',
  waste: 'Waste',
  water: 'Water',
  digital: 'Digital & streaming',
};

export interface V2Inputs {
  mode: Mode;
  event: {
    country: string; // ISO alpha-2, e.g. "ZA"
    days: number;
    attendees: number;
    venueType?: 'indoor' | 'outdoor' | 'hybrid' | 'virtual';
    /** Organiser operates the venue (own premises): energy becomes Scope 1/2 instead of Scope 3. */
    organiserControlsVenue?: boolean;
    /** Include the extra warming effect of high-altitude flight emissions (default true, as DESNZ). */
    includeRadiativeForcing?: boolean;
  };
  energy?: {
    electricityKwh?: number;
    /** Fallback when there is no meter reading: floor area x hours x intensity. */
    floorAreaM2?: number;
    hoursPerDay?: number;
    intensityKwhPerM2Hour?: number;
    /** Share of electricity covered by renewable certificates (REC/I-REC) or a PPA, 0–100. */
    renewableSharePct?: number;
    renewableEvidence?: boolean;
    dieselLitres?: number;
    petrolLitres?: number;
    lpgLitres?: number;
    gasKwh?: number;
    quality?: DataQuality;
  };
  travel?: {
    segments: Array<{
      group: Group;
      mode: TravelMode;
      oneWayKm: number;
      people: number;
      returnTrip?: boolean;
      /** People per car (car modes only; default is an EcobServe assumption of 1.5). */
      carOccupancy?: number;
    }>;
    /** When segments come from a survey: responses / attendees, shown on the report. */
    surveyResponseRate?: number;
    quality?: DataQuality;
  };
  accommodation?: {
    stays: Array<{ group: Group; country: string; roomNights: number }>;
    quality?: DataQuality;
  };
  catering?: {
    meals?: Partial<Record<'beef' | 'other_meat' | 'fish' | 'vegetarian' | 'vegan', number>>;
    drinks?: Partial<Record<'hot' | 'soft' | 'alcoholic' | 'bottled_water', number>>;
    quality?: DataQuality;
  };
  materials?: {
    items: Array<{ label?: string; material: keyof typeof FACTOR_SET.material | string; kg: number; expectedUses?: number }>;
    quality?: DataQuality;
  };
  freight?: {
    legs: Array<{ label?: string; mode: 'hgv' | 'van' | 'rail' | 'sea' | 'air'; tonnes: number; km: number }>;
    quality?: DataQuality;
  };
  waste?: {
    streams: Array<{ treatment: keyof typeof FACTOR_SET.waste | string; kg: number }>;
    quality?: DataQuality;
  };
  water?: { m3?: number; quality?: DataQuality };
  digital?: { viewerHours?: number; quality?: DataQuality };
  /** Plan mode: target kg CO2e per category (and/or total), used for bid packs and plan vs actual. */
  targets?: Partial<Record<CategoryKey | 'total', number>>;
}

export type ScopeKey = 'scope1' | 'scope2' | 'scope3';

export interface Line {
  category: CategoryKey;
  label: string;
  quantity: number;
  unit: string;
  factorKey: string;
  factor: number;
  kg: number;
  scope: ScopeKey;
  /** GHG Protocol Scope 3 category, e.g. "1 Purchased goods & services". */
  scope3Category?: string;
}

export interface CategoryResult {
  kg: number;
  measured: boolean;
  quality: DataQuality | null;
  lines: Line[];
}

export interface V2Result {
  engineVersion: string;
  factorSetVersion: string;
  factorSetReviewed: boolean;
  mode: Mode;
  totalKg: number;
  perAttendeeKg: number;
  categories: Record<CategoryKey, CategoryResult>;
  scopes: {
    scope1: number;
    scope2LocationBased: number;
    scope2MarketBased: number;
    scope3: number;
    scope3ByCategory: Record<string, number>;
  };
  dataQuality: { score: number; uncertaintyPct: number; lowKg: number; highKg: number; primarySharePct: number };
  coverage: { measured: number; total: number; missing: CategoryKey[] };
  /** Score from the four categories the reference bands cover (energy, travel, catering, materials). */
  greenScore: number;
  energy: { electricityKwh: number; fuelKwhEquivalent: number; renewableSharePct: number; gridCountry: string };
  waste: { totalKg: number; diversionRatePct: number | null };
  water: { m3: number | null };
  flights: { kg: number; kgWithoutRadiativeForcing: number; radiativeForcingIncluded: boolean };
  travel: { surveyResponseRate: number | null };
  factorsUsed: Array<{ key: string } & Factor>;
  /** Targets set in Plan mode, with the result against each. */
  targets: Array<{ category: CategoryKey | 'total'; targetKg: number; resultKg: number; met: boolean }>;
  warnings: string[];
}

const UNCERTAINTY: Record<DataQuality, number> = { primary: 0.05, secondary: 0.15, estimate: 0.3 };
const DEFAULT_INTENSITY: Record<string, number> = FACTOR_SET.assumptions.venueIntensityKwhPerM2Hour as any;

const n = (v: unknown): number => {
  const x = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return Number.isFinite(x) && x > 0 ? x : 0;
};

const isCar = (m: string) => m.startsWith('car_') || m === 'motorbike';

export function calculateFootprintV2(input: V2Inputs): V2Result {
  const warnings: string[] = [];
  const factorsUsed = new Map<string, Factor>();
  const recordFactor = (key: string, f: Factor) => { factorsUsed.set(key, f); return f.value; };

  const attendees = Math.max(1, Math.round(n(input.event.attendees)));
  const days = Math.max(1, n(input.event.days) || 1);
  const controls = !!input.event.organiserControlsVenue;
  const rf = input.event.includeRadiativeForcing !== false;
  const venueType = input.event.venueType || 'indoor';
  const grid = gridFactor(input.event.country);
  if (grid.country === 'WORLD') warnings.push(`No grid factor for "${input.event.country}"; the world average was used.`);

  const cats = Object.fromEntries(CATEGORY_KEYS.map((k) => [k, { kg: 0, measured: false, quality: null, lines: [] }])) as unknown as Record<CategoryKey, CategoryResult>;
  const add = (line: Omit<Line, 'kg'> & { kg?: number }) => {
    const kg = line.kg ?? line.quantity * line.factor;
    if (!(kg >= 0)) return;
    cats[line.category].lines.push({ ...line, kg });
    cats[line.category].kg += kg;
  };
  const mark = (c: CategoryKey, quality: DataQuality | undefined, fallback: DataQuality) => {
    if (cats[c].lines.length) { cats[c].measured = true; cats[c].quality = quality ?? fallback; }
  };

  // ---------------- Energy ----------------
  let electricityKwh = 0;
  let fuelKwhEq = 0;
  let renewableShare = 0;
  let scope2Market = 0;
  if (input.energy) {
    const e = input.energy;
    let energyQuality: DataQuality = 'primary';
    electricityKwh = n(e.electricityKwh);
    if (!electricityKwh && n(e.floorAreaM2)) {
      const intensity = n(e.intensityKwhPerM2Hour) || DEFAULT_INTENSITY[venueType] || 0.08;
      electricityKwh = n(e.floorAreaM2) * (n(e.hoursPerDay) || FACTOR_SET.assumptions.defaultHoursPerDay.value) * days * intensity;
      warnings.push('Venue electricity estimated from floor area using EcobServe assumptions; enter metered kWh for a measured result.');
      energyQuality = 'estimate';
    }
    if (electricityKwh) {
      const f = recordFactor(`grid.${grid.country}`, grid);
      add({
        category: 'energy', label: `Grid electricity (${grid.country}, location-based)`, quantity: electricityKwh, unit: 'kWh',
        factorKey: `grid.${grid.country}`, factor: f, scope: controls ? 'scope2' : 'scope3',
        scope3Category: controls ? undefined : '1 Purchased goods & services',
      });
      renewableShare = Math.min(100, n(e.renewableSharePct));
      if (renewableShare && !e.renewableEvidence) {
        warnings.push('Renewable electricity share entered without certificate evidence; the market-based figure ignores it.');
        renewableShare = 0;
      }
      scope2Market = controls ? electricityKwh * f * (1 - renewableShare / 100) : 0;
    }
    const fuels: Array<[string, number, string]> = [
      ['diesel_litre', n(e.dieselLitres), 'Generator diesel'],
      ['petrol_litre', n(e.petrolLitres), 'Generator petrol'],
      ['lpg_litre', n(e.lpgLitres), 'LPG (cooking/heating)'],
      ['natural_gas_kwh', n(e.gasKwh), 'Natural gas'],
    ];
    for (const [key, qty, label] of fuels) {
      if (!qty) continue;
      const f = recordFactor(`fuel.${key}`, FACTOR_SET.fuel[key]);
      add({
        category: 'energy', label, quantity: qty, unit: FACTOR_SET.fuel[key].unit, factorKey: `fuel.${key}`, factor: f,
        scope: controls ? 'scope1' : 'scope3', scope3Category: controls ? undefined : '1 Purchased goods & services',
      });
      fuelKwhEq += key === 'natural_gas_kwh' ? qty : key === 'diesel_litre' ? qty * 10.0 : key === 'petrol_litre' ? qty * 9.1 : qty * 7.1;
    }
    mark('energy', e.quality, energyQuality);
  }

  // ---------------- Travel ----------------
  let flightKg = 0;
  let flightKgNoRf = 0;
  if (input.travel?.segments?.length) {
    for (const s of input.travel.segments) {
      const people = n(s.people);
      const km = n(s.oneWayKm) * (s.returnTrip === false ? 1 : 2);
      if (!people || !km) continue;
      const staff = s.group === 'staff';
      const scope3Category = staff ? '6 Business travel' : 'Attendee travel (GHG Protocol: other)';
      if (s.mode === 'car_electric') {
        const occ = Math.max(1, n(s.carOccupancy) || FACTOR_SET.assumptions.carOccupancy.value);
        const f = recordFactor(`grid.${grid.country}`, grid) * FACTOR_SET.evKwhPerKm;
        factorsUsed.set('travel.ev_kwh_per_km', { value: FACTOR_SET.evKwhPerKm, unit: 'kWh/km', source: 'Derived from DESNZ 2025 average BEV (0.03663 kg/km) ÷ UK grid (0.177 kg/kWh)', year: 2025 });
        add({ category: 'travel', label: `${staff ? 'Staff' : 'Attendees'}: electric car`, quantity: (people / occ) * km, unit: 'vehicle-km', factorKey: 'ev', factor: f, scope: 'scope3', scope3Category });
        continue;
      }
      const factor = FACTOR_SET.travel[s.mode];
      if (!factor) { warnings.push(`Unknown travel mode "${s.mode}" skipped.`); continue; }
      const isFlight = s.mode.startsWith('flight_');
      recordFactor(`travel.${s.mode}`, factor);
      const f = isFlight && !rf ? (factor.valueWithoutRF ?? factor.value) : factor.value;
      const qty = isCar(s.mode) ? (people / Math.max(1, n(s.carOccupancy) || FACTOR_SET.assumptions.carOccupancy.value)) * km : people * km;
      const kg = qty * f;
      if (isFlight) { flightKg += kg; flightKgNoRf += qty * (factor.valueWithoutRF ?? factor.value); }
      add({
        category: 'travel', label: `${staff ? 'Staff' : 'Attendees'}: ${s.mode.replace(/_/g, ' ')}`, quantity: qty,
        unit: isCar(s.mode) ? 'vehicle-km' : 'passenger-km', factorKey: `travel.${s.mode}`, factor: f, kg, scope: 'scope3', scope3Category,
      });
    }
    const rate = input.travel.surveyResponseRate;
    mark('travel', input.travel.quality, rate !== undefined ? (rate >= 0.5 ? 'primary' : 'secondary') : 'estimate');
  }

  // ---------------- Accommodation ----------------
  if (input.accommodation?.stays?.length) {
    for (const st of input.accommodation.stays) {
      const nights = n(st.roomNights);
      if (!nights) continue;
      const hf = hotelFactor(st.country);
      const f = recordFactor(`hotel.${hf.country}`, hf);
      add({
        category: 'accommodation', label: `${st.group === 'staff' ? 'Staff' : 'Attendees'}: hotel (${hf.country})`, quantity: nights, unit: 'room-night',
        factorKey: `hotel.${hf.country}`, factor: f, scope: 'scope3', scope3Category: st.group === 'staff' ? '6 Business travel' : 'Attendee travel (GHG Protocol: other)',
      });
    }
    mark('accommodation', input.accommodation.quality, 'secondary');
  }

  // ---------------- Catering ----------------
  if (input.catering) {
    for (const [k, qty] of Object.entries(input.catering.meals || {})) {
      if (!n(qty) || !FACTOR_SET.meal[k]) continue;
      const f = recordFactor(`meal.${k}`, FACTOR_SET.meal[k]);
      add({ category: 'catering', label: `Meals: ${k.replace('_', ' ')}`, quantity: n(qty), unit: FACTOR_SET.meal[k].unit, factorKey: `meal.${k}`, factor: f, scope: 'scope3', scope3Category: '1 Purchased goods & services' });
    }
    if (Object.values(input.catering.drinks || {}).some((v) => n(v) > 0)) {
      warnings.push('Drinks are included in the per-meal diet factors and are not counted separately.');
    }
    for (const [k, qty] of Object.entries(input.catering.drinks || {})) {
      if (!n(qty) || !FACTOR_SET.drink[k]) continue;
      const f = recordFactor(`drink.${k}`, FACTOR_SET.drink[k]);
      add({ category: 'catering', label: `Drinks: ${k.replace('_', ' ')}`, quantity: n(qty), unit: 'serving', factorKey: `drink.${k}`, factor: f, scope: 'scope3', scope3Category: '1 Purchased goods & services' });
    }
    mark('catering', input.catering.quality, 'secondary');
  }

  // ---------------- Materials (incl. stands and merchandise) ----------------
  if (input.materials?.items?.length) {
    for (const it of input.materials.items) {
      const kg = n(it.kg);
      const factor = FACTOR_SET.material[it.material as string];
      if (!kg) continue;
      if (!factor) { warnings.push(`Unknown material "${it.material}" skipped.`); continue; }
      const uses = Math.max(1, Math.round(n(it.expectedUses) || 1));
      const f = recordFactor(`material.${it.material}`, factor);
      add({
        category: 'materials', label: `${it.label || it.material}${uses > 1 ? ` (reused ${uses}x, 1/${uses} allocated)` : ''}`,
        quantity: kg / uses, unit: 'kg', factorKey: `material.${it.material}`, factor: f, scope: 'scope3', scope3Category: '1 Purchased goods & services',
      });
    }
    mark('materials', input.materials.quality, 'secondary');
  }

  // ---------------- Freight ----------------
  if (input.freight?.legs?.length) {
    for (const leg of input.freight.legs) {
      const tkm = n(leg.tonnes) * n(leg.km);
      const factor = FACTOR_SET.freight[leg.mode];
      if (!tkm || !factor) continue;
      const f = recordFactor(`freight.${leg.mode}`, factor);
      add({ category: 'freight', label: leg.label || `Freight by ${leg.mode}`, quantity: tkm, unit: 'tonne-km', factorKey: `freight.${leg.mode}`, factor: f, scope: 'scope3', scope3Category: '4 Upstream transportation' });
    }
    mark('freight', input.freight.quality, 'secondary');
  }

  // ---------------- Waste ----------------
  let wasteTotal = 0;
  let wasteDiverted = 0;
  if (input.waste?.streams?.length) {
    for (const st of input.waste.streams) {
      const kg = n(st.kg);
      const factor = FACTOR_SET.waste[st.treatment as string];
      if (!kg) continue;
      if (!factor) { warnings.push(`Unknown waste treatment "${st.treatment}" skipped.`); continue; }
      wasteTotal += kg;
      if (!String(st.treatment).startsWith('landfill')) wasteDiverted += kg;
      const f = recordFactor(`waste.${st.treatment}`, factor);
      add({ category: 'waste', label: `Waste: ${String(st.treatment).replace(/_/g, ' ')}`, quantity: kg, unit: 'kg', factorKey: `waste.${st.treatment}`, factor: f, scope: 'scope3', scope3Category: '5 Waste generated in operations' });
    }
    mark('waste', input.waste.quality, 'primary');
  }

  // ---------------- Water ----------------
  const waterM3 = input.water ? n(input.water.m3) : 0;
  if (waterM3) {
    const f = recordFactor('water', FACTOR_SET.water);
    add({ category: 'water', label: 'Water supply & treatment', quantity: waterM3, unit: 'm3', factorKey: 'water', factor: f, scope: 'scope3', scope3Category: '1 Purchased goods & services' });
    mark('water', input.water?.quality, 'primary');
  }

  // ---------------- Digital ----------------
  const viewerHours = input.digital ? n(input.digital.viewerHours) : 0;
  if (viewerHours) {
    const f = recordFactor('streaming', FACTOR_SET.streaming);
    add({ category: 'digital', label: 'Streaming (viewer-hours)', quantity: viewerHours, unit: 'viewer-hour', factorKey: 'streaming', factor: f, scope: 'scope3', scope3Category: '1 Purchased goods & services' });
    mark('digital', input.digital?.quality, 'secondary');
  }

  // ---------------- Totals ----------------
  const totalKg = CATEGORY_KEYS.reduce((s, k) => s + cats[k].kg, 0);
  const allLines = CATEGORY_KEYS.flatMap((k) => cats[k].lines);
  const scope1 = allLines.filter((l) => l.scope === 'scope1').reduce((s, l) => s + l.kg, 0);
  const scope2 = allLines.filter((l) => l.scope === 'scope2').reduce((s, l) => s + l.kg, 0);
  const scope3Lines = allLines.filter((l) => l.scope === 'scope3');
  const scope3ByCategory: Record<string, number> = {};
  for (const l of scope3Lines) scope3ByCategory[l.scope3Category || 'Other'] = (scope3ByCategory[l.scope3Category || 'Other'] || 0) + l.kg;

  // Data quality: primary counts fully, secondary half, estimates not at all.
  let qualityWeighted = 0;
  let primaryKg = 0;
  let varianceSum = 0;
  for (const k of CATEGORY_KEYS) {
    const c = cats[k];
    if (!c.measured || !c.quality) continue;
    qualityWeighted += c.kg * (c.quality === 'primary' ? 1 : c.quality === 'secondary' ? 0.5 : 0);
    if (c.quality === 'primary') primaryKg += c.kg;
    varianceSum += (c.kg * UNCERTAINTY[c.quality]) ** 2;
  }
  const uncertaintyKg = Math.sqrt(varianceSum);
  const missing = CATEGORY_KEYS.filter((k) => !cats[k].measured);
  if (!cats.travel.measured && venueType !== 'virtual') warnings.push('Travel is not measured; it is usually the largest share of an event footprint.');

  const coreKg = cats.energy.kg + cats.travel.kg + cats.catering.kg + cats.materials.kg;
  const round = (x: number, dp = 1) => Math.round(x * 10 ** dp) / 10 ** dp;
  for (const k of CATEGORY_KEYS) {
    cats[k].kg = round(cats[k].kg);
    cats[k].lines = cats[k].lines.map((l) => ({ ...l, quantity: round(l.quantity, 2), kg: round(l.kg, 2) }));
  }

  return {
    engineVersion: ENGINE_VERSION,
    factorSetVersion: FACTOR_SET.version,
    factorSetReviewed: FACTOR_SET.reviewed,
    mode: input.mode,
    totalKg: round(totalKg),
    perAttendeeKg: round(totalKg / attendees, 2),
    categories: cats,
    scopes: {
      scope1: round(scope1),
      scope2LocationBased: round(scope2),
      scope2MarketBased: round(scope2Market),
      scope3: round(scope3Lines.reduce((s, l) => s + l.kg, 0)),
      scope3ByCategory: Object.fromEntries(Object.entries(scope3ByCategory).map(([k, v]) => [k, round(v)])),
    },
    dataQuality: {
      score: totalKg ? Math.round((qualityWeighted / totalKg) * 100) : 0,
      primarySharePct: totalKg ? Math.round((primaryKg / totalKg) * 100) : 0,
      uncertaintyPct: totalKg ? Math.round((uncertaintyKg / totalKg) * 100) : 0,
      lowKg: round(Math.max(0, totalKg - uncertaintyKg)),
      highKg: round(totalKg + uncertaintyKg),
    },
    coverage: { measured: CATEGORY_KEYS.length - missing.length, total: CATEGORY_KEYS.length, missing },
    greenScore: computeGreenScore(coreKg, attendees, venueType),
    energy: { electricityKwh: round(electricityKwh), fuelKwhEquivalent: round(fuelKwhEq), renewableSharePct: renewableShare, gridCountry: grid.country },
    waste: { totalKg: round(wasteTotal), diversionRatePct: wasteTotal ? Math.round((wasteDiverted / wasteTotal) * 100) : null },
    water: { m3: waterM3 || null },
    flights: { kg: round(flightKg), kgWithoutRadiativeForcing: round(flightKgNoRf), radiativeForcingIncluded: rf },
    travel: { surveyResponseRate: input.travel?.surveyResponseRate ?? null },
    factorsUsed: [...factorsUsed.entries()].map(([key, f]) => ({ key, ...f })),
    targets: Object.entries(input.targets || {})
      .filter(([k, v]) => (k === 'total' || (CATEGORY_KEYS as readonly string[]).includes(k)) && n(v) > 0)
      .map(([k, v]) => {
        const resultKg = k === 'total' ? round(totalKg) : cats[k as CategoryKey].kg;
        return { category: k as CategoryKey | 'total', targetKg: n(v), resultKg, met: resultKg <= n(v) };
      }),
    warnings,
  };
}

/** Plan vs actual, by category (P1-07). */
export function comparePlanToActual(plan: V2Result, actual: V2Result) {
  return CATEGORY_KEYS.map((k) => {
    const p = plan.categories[k].kg;
    const a = actual.categories[k].kg;
    return {
      category: k,
      label: CATEGORY_LABELS[k],
      planKg: plan.categories[k].measured ? p : null,
      actualKg: actual.categories[k].measured ? a : null,
      differenceKg: plan.categories[k].measured && actual.categories[k].measured ? Math.round((a - p) * 10) / 10 : null,
      differencePct: plan.categories[k].measured && actual.categories[k].measured && p ? Math.round(((a - p) / p) * 100) : null,
    };
  });
}
