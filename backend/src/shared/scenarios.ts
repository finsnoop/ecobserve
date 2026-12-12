/**
 * Reduction levers and format comparison, computed with the sourced v2 engine.
 *
 * Every saving here is the difference between two runs of calculateFootprintV2: the user's
 * own inputs, and the same inputs with one change applied. No percentage is assumed; if the
 * user has not entered the data a lever acts on, the lever is not offered.
 *
 * Must stay free of Node- and browser-specific imports (shared with the frontend).
 */
import { calculateFootprintV2, type V2Inputs, type V2Result, type CategoryKey, type TravelMode } from './footprint-v2';

export interface Lever {
  id: string;
  title: string;
  /** What changes, in the user's own quantities. */
  change: string;
  category: CategoryKey;
  baselineKg: number;
  scenarioKg: number;
  savingKg: number;
  savingPct: number;
  /**
   * location: changes the reported footprint (totalKg).
   * market:   changes only market-based Scope 2 reporting (certificates for renewable electricity).
   */
  basis: 'location' | 'market';
  /** Conditions the user must check before relying on the figure. */
  caveat?: string;
}

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const round = (x: number, dp = 1) => Math.round(x * 10 ** dp) / 10 ** dp;
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

const SHORT_FLIGHTS: TravelMode[] = ['flight_domestic', 'flight_short_economy', 'flight_short_business'];
/** Rail is offered only for flights up to this one-way distance (a journey of roughly a day by train). */
export const RAIL_SWITCH_MAX_KM = 800;

function lever(base: V2Result, scenario: V2Inputs, l: Omit<Lever, 'baselineKg' | 'scenarioKg' | 'savingKg' | 'savingPct'>): Lever | null {
  const after = calculateFootprintV2(scenario);
  const savingKg = round(base.totalKg - after.totalKg);
  if (!(savingKg > 0)) return null;
  return { ...l, baselineKg: base.totalKg, scenarioKg: after.totalKg, savingKg, savingPct: round((savingKg / base.totalKg) * 100) };
}

export function computeLevers(inputs: V2Inputs): Lever[] {
  const base = calculateFootprintV2(inputs);
  if (!(base.totalKg > 0)) return [];
  const out: Array<Lever | null> = [];

  // Catering: beef → vegetarian; all meat → vegetarian.
  const meals = inputs.catering?.meals || {};
  const beef = num(meals.beef);
  const otherMeat = num(meals.other_meat);
  if (beef) {
    const s = clone(inputs);
    s.catering!.meals = { ...meals, beef: 0, vegetarian: num(meals.vegetarian) + beef };
    out.push(lever(base, s, { id: 'meals-beef-to-vegetarian', title: 'Replace beef meals with vegetarian meals', change: `${beef} beef meals served as vegetarian`, category: 'catering', basis: 'location' }));
  }
  if (otherMeat && (beef || otherMeat)) {
    const s = clone(inputs);
    s.catering!.meals = { ...meals, beef: 0, other_meat: 0, vegetarian: num(meals.vegetarian) + beef + otherMeat };
    out.push(lever(base, s, { id: 'meals-meat-to-vegetarian', title: 'Serve a vegetarian menu', change: `${beef + otherMeat} meat meals served as vegetarian`, category: 'catering', basis: 'location' }));
  }

  // Travel: short flights → rail; cars → coach.
  const segs = inputs.travel?.segments || [];
  const railable = segs.filter((g) => SHORT_FLIGHTS.includes(g.mode) && num(g.oneWayKm) <= RAIL_SWITCH_MAX_KM);
  if (railable.length) {
    const s = clone(inputs);
    s.travel!.segments = s.travel!.segments.map((g) =>
      SHORT_FLIGHTS.includes(g.mode) && num(g.oneWayKm) <= RAIL_SWITCH_MAX_KM ? { ...g, mode: g.mode === 'flight_domestic' ? 'rail_national' : 'rail_international' } : g);
    const people = railable.reduce((t, g) => t + num(g.people), 0);
    out.push(lever(base, s, {
      id: 'flights-to-rail', title: 'Travel by train instead of short flights', change: `${people} travellers on flights of up to ${RAIL_SWITCH_MAX_KM} km take the train`,
      category: 'travel', basis: 'location', caveat: 'Only where a rail connection exists for these journeys.',
    }));
  }
  const cars = segs.filter((g) => g.mode.startsWith('car_') && g.mode !== 'car_electric');
  if (cars.length) {
    const s = clone(inputs);
    s.travel!.segments = s.travel!.segments.map((g) => (g.mode.startsWith('car_') && g.mode !== 'car_electric' ? { ...g, mode: 'coach', carOccupancy: undefined } : g));
    const people = cars.reduce((t, g) => t + num(g.people), 0);
    out.push(lever(base, s, {
      id: 'cars-to-coach', title: 'Run a coach shuttle instead of car travel', change: `${people} car travellers use a coach`,
      category: 'travel', basis: 'location', caveat: 'Assumes the coach replaces the same journeys.',
    }));
  }

  // Materials: drop printed paper.
  const items = inputs.materials?.items || [];
  const paperKg = items.filter((i) => i.material === 'paper').reduce((t, i) => t + num(i.kg), 0);
  if (paperKg) {
    const s = clone(inputs);
    s.materials!.items = s.materials!.items.filter((i) => i.material !== 'paper');
    out.push(lever(base, s, { id: 'paperless', title: 'Go paperless', change: `${round(paperKg)} kg of printed paper replaced by digital`, category: 'materials', basis: 'location' }));
  }

  // Waste: divert landfill to recycling (general) and composting (food).
  const streams = inputs.waste?.streams || [];
  const landfillKg = streams.filter((st) => String(st.treatment).startsWith('landfill')).reduce((t, st) => t + num(st.kg), 0);
  if (landfillKg) {
    const s = clone(inputs);
    s.waste!.streams = s.waste!.streams.map((st) =>
      st.treatment === 'landfill_food' ? { ...st, treatment: 'composting' } : st.treatment === 'landfill_general' ? { ...st, treatment: 'recycling' } : st);
    out.push(lever(base, s, {
      id: 'divert-waste', title: 'Divert waste from landfill', change: `${round(landfillKg)} kg recycled or composted instead of landfilled`,
      category: 'waste', basis: 'location', caveat: 'Needs separated waste streams and a contractor who recycles and composts them.',
    }));
  }

  // Electricity: renewable certificates change market-based Scope 2 reporting, not the location-based total.
  const kwh = base.energy.electricityKwh;
  if (kwh && base.energy.renewableSharePct < 100) {
    const gridLine = base.categories.energy.lines.find((l) => l.factorKey.startsWith('grid.'));
    const marketKg = gridLine ? round(gridLine.kg * (1 - base.energy.renewableSharePct / 100)) : 0;
    if (marketKg > 0) out.push({
      id: 'renewable-electricity', title: 'Cover venue electricity with renewable certificates (REC / I-REC)', change: `${round(kwh)} kWh matched by certificates`,
      category: 'energy', basis: 'market', baselineKg: marketKg, scenarioKg: 0, savingKg: marketKg, savingPct: 100,
      caveat: 'Reduces market-based Scope 2 reporting only; the location-based footprint is unchanged.',
    });
  }

  return (out.filter(Boolean) as Lever[]).sort((a, b) => (a.basis === b.basis ? b.savingKg - a.savingKg : a.basis === 'location' ? -1 : 1));
}

export interface FormatOption {
  format: 'in-person' | 'hybrid' | 'virtual';
  remoteSharePct: number;
  totalKg: number;
  perAttendeeKg: number;
}

/**
 * Compare formats for the same event. Remote attendees do not travel, stay or eat at the venue,
 * and stream instead (viewer-hours = remote attendees x days x hours per day).
 * Venue energy is kept for in-person and hybrid, and removed for fully virtual.
 */
export function compareFormats(inputs: V2Inputs, hybridRemoteSharePct: number, hoursPerDay: number): FormatOption[] {
  const attendees = Math.max(1, num(inputs.event.attendees));
  const days = Math.max(1, num(inputs.event.days) || 1);
  const run = (share: number): FormatOption => {
    const keep = 1 - share;
    const s = clone(inputs);
    if (s.travel) s.travel.segments = s.travel.segments.map((g) => ({ ...g, people: g.group === 'attendee' ? num(g.people) * keep : g.people }));
    if (s.accommodation) s.accommodation.stays = s.accommodation.stays.map((st) => ({ ...st, roomNights: st.group === 'attendee' ? num(st.roomNights) * keep : st.roomNights }));
    if (s.catering?.meals) s.catering.meals = Object.fromEntries(Object.entries(s.catering.meals).map(([k, v]) => [k, num(v) * keep]));
    if (share >= 1) { delete s.energy; s.event.venueType = 'virtual'; }
    const viewerHours = attendees * share * days * Math.max(0, hoursPerDay);
    s.digital = { viewerHours: num(inputs.digital?.viewerHours) + viewerHours, quality: 'estimate' };
    const r = calculateFootprintV2(s);
    return { format: share === 0 ? 'in-person' : share >= 1 ? 'virtual' : 'hybrid', remoteSharePct: Math.round(share * 100), totalKg: r.totalKg, perAttendeeKg: r.perAttendeeKg };
  };
  const h = Math.min(0.95, Math.max(0.05, hybridRemoteSharePct / 100));
  return [run(0), run(h), run(1)];
}
