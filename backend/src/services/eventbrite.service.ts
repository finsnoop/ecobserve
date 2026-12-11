import axios from 'axios';
import { importSurveyCsv, MeasurementError, SURVEY_MODES } from './measurement.service';

/**
 * Eventbrite attendee import (production plan P2-01).
 *
 * The organiser adds registration questions on Eventbrite (for example "How will you travel to
 * the event?", "Roughly how far is your journey, one way, in km?", "How many hotel nights?").
 * EcobServe reads the answers with the organiser's private token, which is used for this
 * request only and never stored. No names or emails are read into EcobServe: only the answers.
 *
 * API: GET https://www.eventbriteapi.com/v3/events/{event_id}/attendees/ (paginated, Bearer token).
 */

/** Map a free-text travel answer to an EcobServe travel mode. Returns null when unclear. */
export function mapTravelAnswer(answer: string): string | null {
  const a = answer.toLowerCase();
  if (SURVEY_MODES.includes(a as any)) return a;
  // Flights first: "business class" contains "bus".
  if (/fl(y|ew|ight)|plane|air/.test(a)) {
    if (/domestic|local|national/.test(a)) return 'flight_domestic';
    if (/long|international|intercontinental/.test(a)) return /business/.test(a) ? 'flight_long_business' : 'flight_long_economy';
    if (/regional|short/.test(a)) return /business/.test(a) ? 'flight_short_business' : 'flight_short_economy';
    return 'flight_domestic';
  }
  if (/walk|cycl|bike|bicycle/.test(a) && !/motor/.test(a)) return 'walk_cycle';
  if (/motorbike|motorcycle|scooter/.test(a)) return 'motorbike';
  if (/minibus|kombi|taxi rank/.test(a)) return 'minibus_taxi';
  if (/uber|bolt|taxi|ride.?hail|cab/.test(a)) return 'taxi';
  if (/gautrain|metro|tram|light rail|underground|subway|myciti/.test(a)) return 'light_rail';
  if (/coach|intercity bus|greyhound|intercape/.test(a)) return 'coach';
  if (/bus/.test(a)) return 'bus';
  if (/train|rail/.test(a)) return /international/.test(a) ? 'rail_international' : 'rail_national';
  if (/electric|ev\b/.test(a)) return 'car_electric';
  if (/hybrid/.test(a)) return 'car_hybrid';
  if (/diesel/.test(a)) return 'car_diesel';
  if (/petrol|gasoline/.test(a)) return 'car_petrol';
  if (/car|drive|driving/.test(a)) return 'car_unknown';
  return null;
}

/** First number in a free-text answer. "1,300" is 1300 (thousands separator); "12,5" is 12.5. */
export const num = (s: string | undefined) => {
  const text = String(s ?? '').replace(/(\d),(\d{3})(?!\d)/g, '$1$2').replace(',', '.');
  const m = text.match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : NaN;
};

interface Options {
  token: string;
  eventbriteEventId: string;
  modeQuestion: string;
  distanceQuestion: string;
  nightsQuestion?: string;
}

export async function importFromEventbrite(eventId: string, organizationId: string, userId: string | null, o: Options, http = axios) {
  if (!o?.token || !/^\w{10,}$/.test(o.token)) throw new MeasurementError('An Eventbrite private token is required');
  if (!/^\d{5,20}$/.test(String(o.eventbriteEventId || ''))) throw new MeasurementError('The Eventbrite event ID is the number in the event URL');
  if (!o.modeQuestion || !o.distanceQuestion) throw new MeasurementError('Give the exact question texts used for travel mode and distance');

  const match = (q: string, wanted?: string) => !!wanted && q.trim().toLowerCase() === wanted.trim().toLowerCase();
  const rows: string[] = ['mode,one_way_km,hotel_nights'];
  let attendees = 0;
  let skipped = 0;
  let continuation: string | undefined;

  for (let page = 0; page < 200; page++) {
    let res;
    try {
      res = await http.get(`https://www.eventbriteapi.com/v3/events/${o.eventbriteEventId}/attendees/`, {
        headers: { Authorization: `Bearer ${o.token}` },
        params: continuation ? { continuation } : {},
        timeout: 15000,
      });
    } catch (e: any) {
      const status = e?.response?.status;
      if (status === 401 || status === 403) throw new MeasurementError('Eventbrite rejected the token or you do not have access to that event', 400);
      if (status === 404) throw new MeasurementError('Eventbrite event not found', 404);
      throw new MeasurementError('Could not reach Eventbrite. Please try again.', 502);
    }
    for (const a of res.data?.attendees || []) {
      if (a.cancelled || a.refunded || a.status === 'Not Attending') continue;
      attendees++;
      const answers: Array<{ question?: string; answer?: string }> = a.answers || [];
      const get = (q?: string) => answers.find((x) => match(String(x.question || ''), q))?.answer;
      const mode = mapTravelAnswer(String(get(o.modeQuestion) || ''));
      const km = num(get(o.distanceQuestion));
      const nights = o.nightsQuestion ? Math.max(0, Math.min(60, Math.round(num(get(o.nightsQuestion)) || 0))) : 0;
      if (!mode || !Number.isFinite(km) || km < 0 || km > 25000) { skipped++; continue; }
      rows.push(`${mode},${km},${nights}`);
    }
    if (!res.data?.pagination?.has_more_items) break;
    continuation = res.data.pagination.continuation;
  }

  if (rows.length === 1) {
    return { attendees, imported: 0, skipped };
  }
  const { imported } = await importSurveyCsv(eventId, organizationId, userId, rows.join('\n'));
  return { attendees, imported, skipped };
}
