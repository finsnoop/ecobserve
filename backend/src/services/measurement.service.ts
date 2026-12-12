import { randomBytes } from 'crypto';
import { query } from '../config/database';
import { invalidateCachePattern } from '../config/redis';
import { calculateFootprintV2, comparePlanToActual, V2Inputs, V2Result, Mode, TravelMode } from '../shared/footprint-v2';

/**
 * Detailed measurement (methodology v2): saved footprints, plan vs actual, the anonymous
 * attendee travel survey, and supplier data requests. Production plan P1-03/P1-07/P2-01/P2-02.
 */

export class MeasurementError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

const MODES: Mode[] = ['estimate', 'plan', 'measure'];
export const SURVEY_MODES: TravelMode[] = [
  'walk_cycle', 'light_rail', 'bus', 'minibus_taxi', 'coach', 'rail_national', 'rail_international', 'taxi',
  'car_petrol', 'car_diesel', 'car_hybrid', 'car_electric', 'car_unknown', 'motorbike',
  'flight_domestic', 'flight_short_economy', 'flight_short_business', 'flight_long_economy',
  'flight_long_premium', 'flight_long_business', 'flight_long_first',
];
const MAX_ARRAY = 500;

const token = () => randomBytes(24).toString('base64url');

const REGION_NAMES = new Intl.DisplayNames(['en'], { type: 'region' });

/** Reject oversized arrays before they reach the engine. The engine itself ignores junk values. */
export function checkInputs(inputs: any): asserts inputs is V2Inputs {
  if (!inputs || typeof inputs !== 'object' || !inputs.event) throw new MeasurementError('inputs.event is required');
  if (!MODES.includes(inputs.mode)) throw new MeasurementError('mode must be estimate, plan or measure');
  if (typeof inputs.event.country !== 'string' || !/^[A-Za-z]{2}$/.test(inputs.event.country)) {
    throw new MeasurementError('event.country must be a 2-letter country code');
  }
  // A well-formed but unassigned code (e.g. "XX") would silently fall back to the world grid factor.
  const upper = inputs.event.country.toUpperCase();
  if (upper !== 'WORLD' && REGION_NAMES.of(upper) === upper) throw new MeasurementError(`event.country "${inputs.event.country}" is not a known country code`);
  const arrays = [inputs.travel?.segments, inputs.accommodation?.stays, inputs.materials?.items, inputs.freight?.legs, inputs.waste?.streams];
  for (const a of arrays) {
    if (a !== undefined && (!Array.isArray(a) || a.length > MAX_ARRAY)) throw new MeasurementError(`Lists may contain at most ${MAX_ARRAY} rows`);
  }
  checkQuantities(inputs, '');
  const { days, attendees } = inputs.event;
  if (!Number.isInteger(days) || days < 1 || days > 366) throw new MeasurementError('event.days must be a whole number from 1 to 366');
  if (typeof attendees !== 'number' || attendees < 0 || attendees > 10_000_000) throw new MeasurementError('event.attendees must be a number from 0 to 10,000,000');
  const e = inputs.energy;
  if (e?.renewableSharePct !== undefined && e.renewableSharePct > 100) throw new MeasurementError('energy.renewableSharePct must be from 0 to 100');
  if (e?.hoursPerDay !== undefined && e.hoursPerDay > 24) throw new MeasurementError('energy.hoursPerDay must be from 0 to 24');
}

/** Fields that hold quantities. Anything under meals, drinks or targets is a quantity too. */
const QUANTITY_KEYS = new Set([
  'days', 'attendees', 'electricityKwh', 'floorAreaM2', 'hoursPerDay', 'intensityKwhPerM2Hour', 'renewableSharePct',
  'dieselLitres', 'petrolLitres', 'lpgLitres', 'gasKwh', 'oneWayKm', 'people', 'carOccupancy', 'surveyResponseRate',
  'roomNights', 'kg', 'expectedUses', 'tonnes', 'km', 'm3', 'viewerHours',
]);
const QUANTITY_MAPS = new Set(['meals', 'drinks', 'targets']);
const MAX_QUANTITY = 1e9;

/**
 * Every quantity must be a real number from 0 to 1e9. The engine would otherwise treat text as
 * zero and accept negative or absurd values, so a typo would silently change a client's footprint.
 */
function checkQuantities(node: any, path: string, parentKey = ''): void {
  if (node === null || typeof node !== 'object') return;
  for (const [key, value] of Object.entries(node)) {
    const here = path ? `${path}.${key}` : key;
    const isQuantity = QUANTITY_KEYS.has(key) || QUANTITY_MAPS.has(parentKey);
    if (value === undefined || value === null) continue;
    if (isQuantity) {
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new MeasurementError(`${here} must be a number`);
      if (value < 0 || value > MAX_QUANTITY) throw new MeasurementError(`${here} must be from 0 to ${MAX_QUANTITY.toLocaleString('en')}`);
    } else if (typeof value === 'number' && (!Number.isFinite(value) || Math.abs(value) > MAX_QUANTITY)) {
      throw new MeasurementError(`${here} is out of range`);
    } else if (typeof value === 'object') {
      checkQuantities(value, here, key);
    }
  }
}

// ----------------------------------------------------------------- footprints

export async function saveFootprint(eventId: string, organizationId: string, userId: string | null, inputs: unknown) {
  checkInputs(inputs);
  const results = calculateFootprintV2(inputs);
  const rows = await query<any>(
    `INSERT INTO event_footprints
       (event_id, organization_id, mode, engine_version, factor_set_version, inputs, results, total_kg, per_attendee_kg, data_quality_score, coverage_measured, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     RETURNING id, mode, created_at`,
    [eventId, organizationId, inputs.mode, results.engineVersion, results.factorSetVersion, JSON.stringify(inputs), JSON.stringify(results),
      results.totalKg, results.perAttendeeKg, results.dataQuality.score, results.coverage.measured, userId]
  );
  // The event list shows each event's latest footprint.
  await invalidateCachePattern(`events:${organizationId}:*`);
  return { id: rows[0].id, mode: rows[0].mode, createdAt: rows[0].created_at, results };
}

export async function listFootprints(eventId: string, organizationId: string) {
  return query(
    `SELECT id, mode, engine_version, factor_set_version, total_kg, per_attendee_kg, data_quality_score, coverage_measured, created_at
       FROM event_footprints WHERE event_id = $1 AND organization_id = $2 ORDER BY created_at DESC LIMIT 100`,
    [eventId, organizationId]
  );
}

export async function getFootprint(id: string, organizationId: string) {
  const rows = await query<any>('SELECT * FROM event_footprints WHERE id = $1 AND organization_id = $2', [id, organizationId]);
  return rows[0] || null;
}

export async function latestFootprint(eventId: string, organizationId: string, mode: Mode): Promise<{ inputs: V2Inputs; results: V2Result; created_at: string } | null> {
  const rows = await query<any>(
    `SELECT inputs, results, created_at FROM event_footprints
      WHERE event_id = $1 AND organization_id = $2 AND mode = $3 ORDER BY created_at DESC LIMIT 1`,
    [eventId, organizationId, mode]
  );
  return rows[0] || null;
}

export async function comparePlanActual(eventId: string, organizationId: string) {
  const [plan, actual] = await Promise.all([
    latestFootprint(eventId, organizationId, 'plan'),
    latestFootprint(eventId, organizationId, 'measure'),
  ]);
  if (!plan || !actual) {
    throw new MeasurementError('Save both a Plan and a Measure calculation to compare them', 404);
  }
  return {
    plan: { totalKg: plan.results.totalKg, createdAt: plan.created_at },
    actual: { totalKg: actual.results.totalKg, createdAt: actual.created_at },
    differenceKg: Math.round((actual.results.totalKg - plan.results.totalKg) * 10) / 10,
    categories: comparePlanToActual(plan.results, actual.results),
  };
}

// ----------------------------------------------------------------- travel survey

export async function getOrCreateSurvey(eventId: string, organizationId: string, userId: string | null) {
  const existing = await query<any>('SELECT * FROM travel_surveys WHERE event_id = $1 AND organization_id = $2', [eventId, organizationId]);
  if (existing[0]) return existing[0];
  const rows = await query<any>(
    `INSERT INTO travel_surveys (event_id, organization_id, token, created_by) VALUES ($1, $2, $3, $4)
     ON CONFLICT (event_id) DO UPDATE SET event_id = EXCLUDED.event_id RETURNING *`,
    [eventId, organizationId, token(), userId]
  );
  return rows[0];
}

export async function setSurveyOpen(eventId: string, organizationId: string, isOpen: boolean) {
  const rows = await query<any>('UPDATE travel_surveys SET is_open = $3 WHERE event_id = $1 AND organization_id = $2 RETURNING *', [eventId, organizationId, isOpen]);
  if (!rows[0]) throw new MeasurementError('Survey not found', 404);
  return rows[0];
}

export async function getPublicSurvey(surveyToken: string) {
  const rows = await query<any>(
    `SELECT s.id, s.is_open, e.name AS event_name, e.start_date, e.location, e.country_code
       FROM travel_surveys s JOIN events e ON e.id = s.event_id WHERE s.token = $1`,
    [surveyToken]
  );
  if (!rows[0]) throw new MeasurementError('Survey not found', 404);
  const r = rows[0];
  return { isOpen: r.is_open, eventName: r.event_name, startDate: r.start_date, location: r.location, country: r.country_code, modes: SURVEY_MODES };
}

interface ResponseInput {
  group?: string; mode?: string; oneWayKm?: number | string; returnTrip?: boolean | string; carOccupancy?: number | string;
  hotelNights?: number | string; hotelCountry?: string;
}

function parseResponse(r: ResponseInput, line?: number) {
  const where = line ? ` (row ${line})` : '';
  const mode = String(r.mode || '').trim() as TravelMode;
  if (!SURVEY_MODES.includes(mode)) throw new MeasurementError(`Unknown travel mode "${r.mode}"${where}`);
  const km = Number(r.oneWayKm);
  if (!Number.isFinite(km) || km < 0 || km > 25000) throw new MeasurementError(`oneWayKm must be between 0 and 25000${where}`);
  const nights = r.hotelNights === undefined || r.hotelNights === '' ? 0 : Number(r.hotelNights);
  if (!Number.isInteger(nights) || nights < 0 || nights > 60) throw new MeasurementError(`hotelNights must be a whole number from 0 to 60${where}`);
  const country = r.hotelCountry ? String(r.hotelCountry).trim().toUpperCase() : null;
  if (country && !/^[A-Z]{2}$/.test(country)) throw new MeasurementError(`hotelCountry must be a 2-letter code${where}`);
  const occ = r.carOccupancy === undefined || r.carOccupancy === '' ? null : Number(r.carOccupancy);
  if (occ !== null && (!Number.isFinite(occ) || occ < 1 || occ > 9)) throw new MeasurementError(`carOccupancy must be 1–9${where}`);
  return {
    group: r.group === 'staff' ? 'staff' : 'attendee',
    mode,
    km,
    returnTrip: !(r.returnTrip === false || r.returnTrip === 'false' || r.returnTrip === 'no'),
    occ,
    nights,
    country,
  };
}

export async function addSurveyResponse(surveyToken: string, body: ResponseInput) {
  const rows = await query<any>('SELECT id, is_open FROM travel_surveys WHERE token = $1', [surveyToken]);
  if (!rows[0]) throw new MeasurementError('Survey not found', 404);
  if (!rows[0].is_open) throw new MeasurementError('This survey is closed', 410);
  const r = parseResponse(body);
  await query(
    `INSERT INTO travel_survey_responses (survey_id, group_type, travel_mode, one_way_km, return_trip, car_occupancy, hotel_nights, hotel_country, source)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'survey')`,
    [rows[0].id, r.group, r.mode, r.km, r.returnTrip, r.occ, r.nights, r.country]
  );
}

/**
 * Import rows from a CSV (e.g. a ticketing platform export). Header row required, columns:
 * mode, one_way_km, return_trip, car_occupancy, hotel_nights, hotel_country, group
 */
export async function importSurveyCsv(eventId: string, organizationId: string, userId: string | null, csv: string) {
  if (typeof csv !== 'string' || !csv.trim()) throw new MeasurementError('CSV text is required');
  const lines = csv.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  if (lines.length < 2) throw new MeasurementError('CSV needs a header row and at least one data row');
  if (lines.length > 20001) throw new MeasurementError('At most 20,000 rows per import');
  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  if (col('mode') < 0 || col('one_way_km') < 0) throw new MeasurementError('CSV must have "mode" and "one_way_km" columns');
  const parsed = lines.slice(1).map((line, i) => {
    const cells = line.split(',').map((c) => c.trim());
    const get = (name: string) => (col(name) >= 0 ? cells[col(name)] : undefined);
    return parseResponse({
      mode: get('mode'), oneWayKm: get('one_way_km'), returnTrip: get('return_trip'), carOccupancy: get('car_occupancy'),
      hotelNights: get('hotel_nights'), hotelCountry: get('hotel_country'), group: get('group'),
    }, i + 2);
  });
  const survey = await getOrCreateSurvey(eventId, organizationId, userId);
  const values: unknown[] = [];
  const tuples = parsed.map((r, i) => {
    const b = i * 8;
    values.push(survey.id, r.group, r.mode, r.km, r.returnTrip, r.occ, r.nights, r.country);
    return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7}, $${b + 8}, 'import')`;
  });
  for (let i = 0; i < tuples.length; i += 1000) {
    await query(
      `INSERT INTO travel_survey_responses (survey_id, group_type, travel_mode, one_way_km, return_trip, car_occupancy, hotel_nights, hotel_country, source)
       VALUES ${tuples.slice(i, i + 1000).join(', ')}`,
      values.slice(i * 8, (i + 1000) * 8)
    );
  }
  return { imported: parsed.length };
}

/**
 * Turn survey responses into engine inputs, scaled up to the full attendance when not
 * everyone answered (the response rate is reported alongside the result).
 */
export async function surveySummary(eventId: string, organizationId: string) {
  const ev = await query<any>('SELECT attendee_count, country_code FROM events WHERE id = $1 AND organization_id = $2', [eventId, organizationId]);
  if (!ev[0]) throw new MeasurementError('Event not found', 404);
  const survey = (await query<any>('SELECT * FROM travel_surveys WHERE event_id = $1 AND organization_id = $2', [eventId, organizationId]))[0];
  if (!survey) return { survey: null };

  const rows = await query<any>(
    `SELECT group_type, travel_mode, return_trip, COALESCE(car_occupancy, 0) AS occ, hotel_country,
            COUNT(*)::int AS people, AVG(one_way_km)::float AS avg_km, SUM(hotel_nights)::int AS nights
       FROM travel_survey_responses WHERE survey_id = $1
      GROUP BY group_type, travel_mode, return_trip, COALESCE(car_occupancy, 0), hotel_country`,
    [survey.id]
  );
  const attendeeResponses = rows.filter((r) => r.group_type === 'attendee').reduce((s, r) => s + r.people, 0);
  const staffResponses = rows.filter((r) => r.group_type === 'staff').reduce((s, r) => s + r.people, 0);
  const attendees = Number(ev[0].attendee_count) || 0;
  const scale = attendees > attendeeResponses && attendeeResponses > 0 ? attendees / attendeeResponses : 1;
  const responseRate = attendees ? Math.min(1, attendeeResponses / attendees) : null;

  const segments = rows.map((r) => ({
    group: r.group_type,
    mode: r.travel_mode,
    oneWayKm: Math.round(r.avg_km * 10) / 10,
    people: Math.round(r.people * (r.group_type === 'attendee' ? scale : 1) * 10) / 10,
    returnTrip: r.return_trip,
    ...(r.occ ? { carOccupancy: Number(r.occ) } : {}),
  }));
  const stayMap = new Map<string, { group: 'attendee' | 'staff'; country: string; roomNights: number }>();
  for (const r of rows) {
    if (!r.nights) continue;
    const country = r.hotel_country || ev[0].country_code || 'WORLD';
    const key = `${r.group_type}:${country}`;
    const prev = stayMap.get(key) || { group: r.group_type, country, roomNights: 0 };
    prev.roomNights += r.nights * (r.group_type === 'attendee' ? scale : 1);
    stayMap.set(key, prev);
  }

  return {
    survey: { token: survey.token, isOpen: survey.is_open, createdAt: survey.created_at },
    responses: { attendees: attendeeResponses, staff: staffResponses },
    expectedAttendees: attendees,
    responseRate,
    scaleFactor: Math.round(scale * 100) / 100,
    derived: {
      travel: { segments, ...(responseRate !== null ? { surveyResponseRate: Math.round(responseRate * 100) / 100 } : {}) },
      accommodation: { stays: [...stayMap.values()].map((s) => ({ ...s, roomNights: Math.round(s.roomNights * 10) / 10 })) },
    },
  };
}

// ----------------------------------------------------------------- supplier data requests

const SUPPLIER_TYPES = ['venue', 'caterer', 'production', 'logistics', 'waste', 'other'];

export async function createSupplierRequest(eventId: string, organizationId: string, userId: string | null, body: any) {
  const name = String(body?.supplierName || '').trim().slice(0, 255);
  const type = String(body?.supplierType || '');
  if (!name) throw new MeasurementError('supplierName is required');
  if (!SUPPLIER_TYPES.includes(type)) throw new MeasurementError(`supplierType must be one of ${SUPPLIER_TYPES.join(', ')}`);
  const rows = await query<any>(
    `INSERT INTO supplier_data_requests (event_id, organization_id, token, supplier_name, supplier_type, message, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, token, supplier_name, supplier_type, status, expires_at, created_at`,
    [eventId, organizationId, token(), name, type, body?.message ? String(body.message).slice(0, 2000) : null, userId]
  );
  return rows[0];
}

export async function listSupplierRequests(eventId: string, organizationId: string) {
  return query(
    `SELECT id, token, supplier_name, supplier_type, status, response, submitted_at, expires_at, created_at
       FROM supplier_data_requests WHERE event_id = $1 AND organization_id = $2 ORDER BY created_at DESC`,
    [eventId, organizationId]
  );
}

export async function cancelSupplierRequest(id: string, organizationId: string) {
  const rows = await query<any>(`UPDATE supplier_data_requests SET status = 'cancelled' WHERE id = $1 AND organization_id = $2 RETURNING id`, [id, organizationId]);
  if (!rows[0]) throw new MeasurementError('Request not found', 404);
}

async function openRequest(requestToken: string) {
  const rows = await query<any>(
    `SELECT r.*, e.name AS event_name, e.start_date, e.location, o.name AS organization_name
       FROM supplier_data_requests r JOIN events e ON e.id = r.event_id JOIN organizations o ON o.id = r.organization_id
      WHERE r.token = $1`,
    [requestToken]
  );
  const r = rows[0];
  if (!r) throw new MeasurementError('Request not found', 404);
  if (r.status === 'cancelled') throw new MeasurementError('This request was cancelled', 410);
  if (new Date(r.expires_at) < new Date()) throw new MeasurementError('This request has expired', 410);
  return r;
}

export async function getPublicSupplierRequest(requestToken: string) {
  const r = await openRequest(requestToken);
  return {
    supplierName: r.supplier_name, supplierType: r.supplier_type, message: r.message, status: r.status,
    eventName: r.event_name, startDate: r.start_date, location: r.location, organizationName: r.organization_name,
    response: r.status === 'submitted' ? r.response : null,
  };
}

const num = (v: unknown, max = 1e9) => {
  if (v === undefined || v === null || v === '') return undefined;
  const x = Number(v);
  if (!Number.isFinite(x) || x < 0 || x > max) throw new MeasurementError('Quantities must be positive numbers');
  return x;
};

/** Suppliers submit primary data; it is tagged "primary" when the organiser merges it into a Measure calculation. */
export async function submitSupplierData(requestToken: string, body: any) {
  const r = await openRequest(requestToken);
  const response = {
    energy: {
      electricityKwh: num(body?.electricityKwh), dieselLitres: num(body?.dieselLitres), lpgLitres: num(body?.lpgLitres),
      gasKwh: num(body?.gasKwh), renewableSharePct: num(body?.renewableSharePct, 100),
    },
    catering: {
      meals: { beef: num(body?.mealsBeef), other_meat: num(body?.mealsOtherMeat), fish: num(body?.mealsFish), vegetarian: num(body?.mealsVegetarian), vegan: num(body?.mealsVegan) },
    },
    waste: {
      landfill_general: num(body?.wasteLandfillKg), landfill_food: num(body?.wasteFoodLandfillKg), recycling: num(body?.wasteRecyclingKg),
      composting: num(body?.wasteCompostKg), donation: num(body?.foodDonatedKg),
    },
    water: { m3: num(body?.waterM3) },
    freight: { tonnes: num(body?.freightTonnes), km: num(body?.freightKm, 100000), mode: ['hgv', 'van', 'rail', 'sea', 'air'].includes(body?.freightMode) ? body.freightMode : undefined },
    evidenceNote: body?.evidenceNote ? String(body.evidenceNote).slice(0, 2000) : undefined,
    contactName: body?.contactName ? String(body.contactName).slice(0, 200) : undefined,
  };
  await query(
    `UPDATE supplier_data_requests SET status = 'submitted', response = $2, submitted_at = CURRENT_TIMESTAMP WHERE id = $1`,
    [r.id, JSON.stringify(response)]
  );
  return { success: true };
}

/**
 * Live screen for the venue (production plan P3-07): response count and the travel footprint
 * of the responses so far. Aggregates only; no individual answers are exposed.
 */
export async function publicLiveSurvey(surveyToken: string) {
  const s = (await query<any>(
    `SELECT s.id, s.is_open, e.name AS event_name, e.country_code FROM travel_surveys s JOIN events e ON e.id = s.event_id WHERE s.token = $1`,
    [surveyToken]
  ))[0];
  if (!s) throw new MeasurementError('Survey not found', 404);
  const rows = await query<any>(
    `SELECT travel_mode, return_trip, COALESCE(car_occupancy, 0) AS occ, COUNT(*)::int AS people, AVG(one_way_km)::float AS km
       FROM travel_survey_responses WHERE survey_id = $1 AND group_type = 'attendee'
      GROUP BY travel_mode, return_trip, COALESCE(car_occupancy, 0)`,
    [s.id]
  );
  const responses = rows.reduce((n, r) => n + r.people, 0);
  const result = calculateFootprintV2({
    mode: 'measure',
    event: { country: s.country_code || 'ZA', days: 1, attendees: Math.max(1, responses) },
    travel: { segments: rows.map((r) => ({ group: 'attendee' as const, mode: r.travel_mode, oneWayKm: r.km, people: r.people, returnTrip: r.return_trip, ...(r.occ ? { carOccupancy: Number(r.occ) } : {}) })) },
  });
  const lowCarbon = rows.filter((r) => ['walk_cycle', 'light_rail', 'bus', 'minibus_taxi', 'coach', 'rail_national', 'rail_international'].includes(r.travel_mode)).reduce((n, r) => n + r.people, 0);
  return {
    eventName: s.event_name,
    isOpen: s.is_open,
    responses,
    travelKg: result.categories.travel.kg,
    perResponseKg: responses ? Math.round((result.categories.travel.kg / responses) * 10) / 10 : null,
    sharedOrActiveTravelPct: responses ? Math.round((lowCarbon / responses) * 100) : null,
    updatedAt: new Date().toISOString(),
  };
}
