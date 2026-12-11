import ExcelJS from 'exceljs';
import { query } from '../config/database';
import { V2Result, CATEGORY_KEYS, CATEGORY_LABELS, comparePlanToActual } from '../shared/footprint-v2';
import { latestFootprint } from './measurement.service';

/**
 * CSV / Excel exports and the per-event reporting pack (production plan P2-04 / P2-05).
 *
 * The reporting pack is one workbook with sheets shaped for:
 *   - GHG Protocol (scopes 1/2/3, Scope 3 categories, location- and market-based Scope 2)
 *   - VSME basic module B3 (energy and GHG emissions) for clients' CSRD value-chain requests
 *   - ISO 20121:2024 performance reporting (results, data quality, lessons, legacy)
 *   - the factors used, with sources, so any figure can be traced
 */

export interface EventRow {
  id: string; name: string; event_type: string | null; start_date: string | null; end_date: string | null;
  location: string | null; country_code: string | null; attendee_count: number | null; status: string | null;
  v1_total_kg: number | null; v1_green_score: number | null;
  measure_total_kg: number | null; measure_per_attendee_kg: number | null; measure_quality: number | null; measure_coverage: number | null;
  plan_total_kg: number | null; created_at: string;
}

export async function listEventsForExport(organizationId: string, clientId?: string): Promise<EventRow[]> {
  return query<EventRow>(
    `SELECT e.id, e.name, e.event_type, e.start_date, e.end_date, e.location, e.country_code, e.attendee_count, e.status, e.created_at,
            ecd.carbon_kg AS v1_total_kg, ecd.green_score AS v1_green_score,
            m.total_kg AS measure_total_kg, m.per_attendee_kg AS measure_per_attendee_kg,
            m.data_quality_score AS measure_quality, m.coverage_measured AS measure_coverage,
            p.total_kg AS plan_total_kg
       FROM events e
       LEFT JOIN event_carbon_data ecd ON ecd.event_id = e.id
       LEFT JOIN LATERAL (SELECT * FROM event_footprints f WHERE f.event_id = e.id AND f.mode = 'measure' ORDER BY f.created_at DESC LIMIT 1) m ON true
       LEFT JOIN LATERAL (SELECT * FROM event_footprints f WHERE f.event_id = e.id AND f.mode = 'plan' ORDER BY f.created_at DESC LIMIT 1) p ON true
      WHERE e.organization_id = $1 AND ($2::uuid IS NULL OR e.client_id = $2::uuid)
      ORDER BY e.start_date DESC NULLS LAST, e.created_at DESC`,
    [organizationId, clientId || null]
  );
}

const EVENT_COLUMNS: Array<[keyof EventRow, string]> = [
  ['name', 'Event'], ['event_type', 'Type'], ['start_date', 'Start date'], ['end_date', 'End date'], ['location', 'Location'],
  ['country_code', 'Country'], ['attendee_count', 'Attendees'], ['status', 'Status'],
  ['plan_total_kg', 'Planned kg CO2e'], ['measure_total_kg', 'Measured kg CO2e'], ['measure_per_attendee_kg', 'Measured kg CO2e per attendee'],
  ['measure_quality', 'Data quality score (0-100)'], ['measure_coverage', 'Categories measured (of 9)'],
  ['v1_total_kg', 'Quick estimate kg CO2e'], ['v1_green_score', 'Quick estimate green score'], ['id', 'Event ID'],
];

/** RFC 4180 CSV, with a guard against spreadsheet formula injection. */
export function toCsv(headers: string[], rows: unknown[][]): string {
  const cell = (v: unknown) => {
    if (v === null || v === undefined) return '';
    let s = v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
    if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

export async function eventsCsv(organizationId: string, clientId?: string): Promise<string> {
  const rows = await listEventsForExport(organizationId, clientId);
  return toCsv(EVENT_COLUMNS.map(([, h]) => h), rows.map((r) => EVENT_COLUMNS.map(([k]) => r[k])));
}

/** Strip a leading formula character from text cells in Excel too. */
const safe = (v: unknown) => (typeof v === 'string' && /^[=+\-@]/.test(v) ? `'${v}` : v);

function styleHeader(ws: ExcelJS.Worksheet) {
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F0EC' } };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
}

export async function eventsXlsx(organizationId: string, clientId?: string): Promise<Buffer> {
  const rows = await listEventsForExport(organizationId, clientId);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'EcobServe';
  const ws = wb.addWorksheet('Events');
  ws.columns = EVENT_COLUMNS.map(([k, h]) => ({ header: h, key: k as string, width: Math.max(12, h.length + 2) }));
  rows.forEach((r) => ws.addRow(Object.fromEntries(EVENT_COLUMNS.map(([k]) => [k, safe(r[k])]))));
  styleHeader(ws);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export class ExportError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export async function eventReportPack(eventId: string, organizationId: string): Promise<{ buffer: Buffer; fileName: string }> {
  const ev = (await query<any>(
    `SELECT e.*, o.name AS organization_name FROM events e JOIN organizations o ON o.id = e.organization_id
      WHERE e.id = $1 AND e.organization_id = $2`,
    [eventId, organizationId]
  ))[0];
  if (!ev) throw new ExportError('Event not found', 404);
  const measured = await latestFootprint(eventId, organizationId, 'measure');
  const plan = await latestFootprint(eventId, organizationId, 'plan');
  const estimate = await latestFootprint(eventId, organizationId, 'estimate');
  const main = measured || plan || estimate;
  if (!main) throw new ExportError('Save a detailed calculation (estimate, plan or measure) for this event first', 404);
  const r: V2Result = main.results;
  const t = (kg: number) => Math.round(kg) / 1000; // tonnes, 3 dp

  const wb = new ExcelJS.Workbook();
  wb.creator = 'EcobServe';
  wb.created = new Date();

  // Summary
  const s = wb.addWorksheet('Summary');
  s.columns = [{ header: 'Item', key: 'k', width: 42 }, { header: 'Value', key: 'v', width: 48 }];
  const sum: Array<[string, unknown]> = [
    ['Organisation', ev.organization_name], ['Event', ev.name], ['Dates', [ev.start_date, ev.end_date].filter(Boolean).map((d: Date) => new Date(d).toISOString().slice(0, 10)).join(' to ')],
    ['Location', ev.location], ['Attendees', ev.attendee_count],
    ['Result type', `${r.mode} (${r.mode === 'measure' ? 'actual data' : r.mode === 'plan' ? 'forecast' : 'early estimate'})`],
    ['Total emissions (t CO2e)', t(r.totalKg)], ['Per attendee (kg CO2e)', r.perAttendeeKg],
    ['Uncertainty range (t CO2e)', `${t(r.dataQuality.lowKg)} – ${t(r.dataQuality.highKg)} (±${r.dataQuality.uncertaintyPct}%)`],
    ['Data quality score (0–100)', r.dataQuality.score], ['Share from primary data', `${r.dataQuality.primarySharePct}%`],
    ['Categories measured', `${r.coverage.measured} of ${r.coverage.total}`],
    ['Not measured', r.coverage.missing.map((k) => CATEGORY_LABELS[k]).join(', ') || 'none'],
    ['Flights include high-altitude warming effect', r.flights.radiativeForcingIncluded ? 'Yes (DESNZ factors with RF)' : 'No'],
    ['Travel survey response rate', r.travel.surveyResponseRate !== null ? `${Math.round(r.travel.surveyResponseRate * 100)}%` : 'n/a'],
    ['Waste diversion rate', r.waste.diversionRatePct !== null ? `${r.waste.diversionRatePct}%` : 'not measured'],
    ['Method', `EcobServe methodology engine ${r.engineVersion}, emission factor set ${r.factorSetVersion}${r.factorSetReviewed ? '' : ' (pending source review)'}`],
    ['Status of this report', 'Calculated from data supplied by the organiser and its suppliers. Not third-party verified.'],
    ['Claims guidance', 'Report measured emissions and reductions. Do not describe the event as "carbon neutral" on the basis of offsets.'],
  ];
  sum.forEach(([k, v]) => s.addRow({ k, v: safe(v) }));
  styleHeader(s);

  // Categories
  const c = wb.addWorksheet('By category');
  c.columns = [{ header: 'Category', key: 'c', width: 32 }, { header: 'kg CO2e', key: 'kg', width: 14 }, { header: 'Share', key: 'p', width: 10 }, { header: 'Measured', key: 'm', width: 10 }, { header: 'Data quality', key: 'q', width: 14 }];
  for (const k of CATEGORY_KEYS) {
    const cat = r.categories[k];
    c.addRow({ c: CATEGORY_LABELS[k], kg: cat.measured ? cat.kg : null, p: cat.measured && r.totalKg ? `${Math.round((cat.kg / r.totalKg) * 100)}%` : '', m: cat.measured ? 'Yes' : 'Not measured', q: cat.quality || '' });
  }
  styleHeader(c);

  // Activity data
  const l = wb.addWorksheet('Activity data');
  l.columns = [
    { header: 'Category', key: 'cat', width: 24 }, { header: 'Line', key: 'label', width: 40 }, { header: 'Quantity', key: 'q', width: 14 },
    { header: 'Unit', key: 'u', width: 14 }, { header: 'Factor (kg CO2e/unit)', key: 'f', width: 20 }, { header: 'kg CO2e', key: 'kg', width: 14 },
    { header: 'Scope', key: 's', width: 10 }, { header: 'Scope 3 category', key: 's3', width: 36 }, { header: 'Factor key', key: 'fk', width: 26 },
  ];
  for (const k of CATEGORY_KEYS) for (const line of r.categories[k].lines) {
    l.addRow({ cat: CATEGORY_LABELS[k], label: safe(line.label), q: line.quantity, u: line.unit, f: line.factor, kg: line.kg, s: line.scope.replace('scope', 'Scope '), s3: line.scope3Category || '', fk: line.factorKey });
  }
  styleHeader(l);

  // GHG Protocol
  const g = wb.addWorksheet('GHG Protocol');
  g.columns = [{ header: 'Scope', key: 's', width: 46 }, { header: 't CO2e', key: 't', width: 14 }];
  g.addRow({ s: 'Scope 1 (fuels burned at venues the organiser controls)', t: t(r.scopes.scope1) });
  g.addRow({ s: 'Scope 2 – location-based', t: t(r.scopes.scope2LocationBased) });
  g.addRow({ s: 'Scope 2 – market-based', t: t(r.scopes.scope2MarketBased) });
  g.addRow({ s: 'Scope 3 – total', t: t(r.scopes.scope3) });
  for (const [cat, kg] of Object.entries(r.scopes.scope3ByCategory)) g.addRow({ s: `   Scope 3 – ${cat}`, t: t(kg) });
  g.addRow({});
  g.addRow({ s: 'Scopes are from the organiser\'s point of view. For the client buying this event, the whole total is Scope 3 Category 1 (purchased services).' });
  styleHeader(g);

  // VSME B3
  const v = wb.addWorksheet('VSME B3');
  v.columns = [{ header: 'VSME basic module B3 – Energy and GHG emissions', key: 'k', width: 60 }, { header: 'Value', key: 'v', width: 18 }, { header: 'Unit', key: 'u', width: 12 }];
  v.addRow({ k: 'Total energy consumption', v: Math.round((r.energy.electricityKwh + r.energy.fuelKwhEquivalent)) / 1000, u: 'MWh' });
  v.addRow({ k: '  of which electricity', v: r.energy.electricityKwh / 1000, u: 'MWh' });
  v.addRow({ k: '  of which renewable electricity (with certificates)', v: Math.round(r.energy.electricityKwh * r.energy.renewableSharePct / 100) / 1000, u: 'MWh' });
  v.addRow({ k: '  of which fuels', v: r.energy.fuelKwhEquivalent / 1000, u: 'MWh' });
  v.addRow({ k: 'Gross Scope 1 GHG emissions', v: t(r.scopes.scope1), u: 't CO2e' });
  v.addRow({ k: 'Gross location-based Scope 2 GHG emissions', v: t(r.scopes.scope2LocationBased), u: 't CO2e' });
  v.addRow({ k: 'Gross market-based Scope 2 GHG emissions', v: t(r.scopes.scope2MarketBased), u: 't CO2e' });
  v.addRow({ k: 'Scope 3 GHG emissions (event value chain)', v: t(r.scopes.scope3), u: 't CO2e' });
  v.addRow({});
  v.addRow({ k: 'Use: answer a client\'s CSRD value-chain request for this event at VSME level.' });
  styleHeader(v);

  // ISO 20121
  const iso = wb.addWorksheet('ISO 20121 reporting');
  iso.columns = [{ header: 'ISO 20121:2024 reporting item', key: 'k', width: 46 }, { header: 'Evidence / value', key: 'v', width: 70 }];
  iso.addRow({ k: 'Performance: greenhouse gas emissions', v: `${t(r.totalKg)} t CO2e (${r.perAttendeeKg} kg per attendee), ${r.mode}` });
  iso.addRow({ k: 'Performance: waste and diversion', v: r.waste.diversionRatePct !== null ? `${r.waste.totalKg} kg, ${r.waste.diversionRatePct}% diverted from landfill` : 'Not measured' });
  iso.addRow({ k: 'Performance: water', v: r.water.m3 ? `${r.water.m3} m3` : 'Not measured' });
  iso.addRow({ k: 'Monitoring and measurement method', v: `EcobServe engine ${r.engineVersion}, factor set ${r.factorSetVersion}; data quality ${r.dataQuality.score}/100` });
  iso.addRow({ k: 'Achievements against objectives', v: '' });
  iso.addRow({ k: 'Lessons learnt', v: '' });
  iso.addRow({ k: 'Legacy', v: '' });
  iso.addRow({ k: 'Issues identified (incl. human rights, digital responsibility, wellbeing)', v: '' });
  iso.addRow({});
  iso.addRow({ k: 'Fill in the blank rows before sharing; ISO 20121:2024 asks for them in the post-event report.' });
  styleHeader(iso);

  // Plan vs actual
  if (plan && measured) {
    const pa = wb.addWorksheet('Plan vs actual');
    pa.columns = [{ header: 'Category', key: 'c', width: 32 }, { header: 'Plan kg', key: 'p', width: 14 }, { header: 'Actual kg', key: 'a', width: 14 }, { header: 'Difference kg', key: 'd', width: 16 }, { header: 'Difference %', key: 'dp', width: 14 }];
    for (const row of comparePlanToActual(plan.results, measured.results)) {
      pa.addRow({ c: row.label, p: row.planKg, a: row.actualKg, d: row.differenceKg, dp: row.differencePct });
    }
    styleHeader(pa);
  }

  // Factors used
  const f = wb.addWorksheet('Emission factors');
  f.columns = [{ header: 'Factor key', key: 'k', width: 28 }, { header: 'kg CO2e per unit', key: 'v', width: 18 }, { header: 'Unit', key: 'u', width: 16 }, { header: 'Source', key: 's', width: 70 }, { header: 'Year', key: 'y', width: 8 }];
  r.factorsUsed.forEach((x) => f.addRow({ k: x.key, v: x.value, u: x.unit, s: x.source, y: x.year }));
  styleHeader(f);

  if (r.warnings.length) {
    const w = wb.addWorksheet('Notes');
    w.columns = [{ header: 'Calculation notes', key: 'n', width: 110 }];
    r.warnings.forEach((n) => w.addRow({ n }));
    styleHeader(w);
  }

  const slug = String(ev.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'event';
  return { buffer: Buffer.from(await wb.xlsx.writeBuffer()), fileName: `ecobserve-report-${slug}.xlsx` };
}
