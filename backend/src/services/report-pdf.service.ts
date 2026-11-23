import { jsPDF } from 'jspdf';
import { query } from '../config/database';
import { CATEGORY_KEYS, CATEGORY_LABELS, comparePlanToActual, V2Result } from '../shared/footprint-v2';
import { latestFootprint } from './measurement.service';
import { ExportError } from './export.service';

/**
 * PDF documents (production plan P2-03 / P2-06):
 *  - Event report: a client-ready summary of a measured (or planned) event.
 *  - Bid pack: the estimate, targets and measurement commitments for a proposal or tender.
 * jsPDF's built-in fonts only cover WinAnsi, so text uses "CO2e", "-" and plain quotes.
 */

const TEAL: [number, number, number] = [18, 92, 80];
const GREY: [number, number, number] = [90, 90, 90];
const t = (kg: number) => `${(kg / 1000).toLocaleString('en-GB', { maximumFractionDigits: 2 })} t`;
const ascii = (s: unknown) => String(s ?? '').replace(/[₂]/g, '2').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\xFF\n]/g, '');

class Doc {
  pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  y = 20;
  readonly left = 18;
  readonly width = 174;

  ensure(h: number) {
    if (this.y + h > 280) { this.pdf.addPage(); this.y = 20; }
  }
  heading(text: string, size = 14) {
    this.ensure(12);
    this.pdf.setFont('helvetica', 'bold').setFontSize(size).setTextColor(...TEAL);
    this.pdf.text(ascii(text), this.left, this.y);
    this.y += size * 0.5 + 2;
  }
  para(text: string, size = 10, color: [number, number, number] = [30, 30, 30]) {
    this.pdf.setFont('helvetica', 'normal').setFontSize(size).setTextColor(...color);
    const lines = this.pdf.splitTextToSize(ascii(text), this.width) as string[];
    for (const line of lines) { this.ensure(size * 0.45); this.pdf.text(line, this.left, this.y); this.y += size * 0.45; }
    this.y += 2;
  }
  table(header: string[], rows: string[][], widths: number[]) {
    const rowH = 6;
    const draw = (cells: string[], bold: boolean) => {
      this.ensure(rowH);
      this.pdf.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(9).setTextColor(30, 30, 30);
      let x = this.left;
      cells.forEach((c, i) => {
        const txt = (this.pdf.splitTextToSize(ascii(c), widths[i] - 2) as string[])[0] || '';
        this.pdf.text(txt, x + 1, this.y);
        x += widths[i];
      });
      this.y += rowH;
      this.pdf.setDrawColor(220, 220, 220).line(this.left, this.y - 4.5, this.left + this.width, this.y - 4.5);
    };
    draw(header, true);
    rows.forEach((r) => draw(r, false));
    this.y += 3;
  }
  footer(org: string) {
    const pages = this.pdf.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      this.pdf.setPage(i);
      this.pdf.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...GREY);
      this.pdf.text(ascii(`${org} - prepared with EcobServe - page ${i} of ${pages}`), this.left, 290);
    }
  }
  buffer() { return Buffer.from(this.pdf.output('arraybuffer')); }
}

async function loadEvent(eventId: string, organizationId: string) {
  const ev = (await query<any>(
    `SELECT e.*, o.name AS organization_name, c.name AS client_name FROM events e
       JOIN organizations o ON o.id = e.organization_id LEFT JOIN clients c ON c.id = e.client_id
      WHERE e.id = $1 AND e.organization_id = $2`,
    [eventId, organizationId]
  ))[0];
  if (!ev) throw new ExportError('Event not found', 404);
  return ev;
}

const slug = (name: string) => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'event';
const dateStr = (d?: Date | string | null) => (d ? new Date(d).toISOString().slice(0, 10) : '');

function categoryRows(r: V2Result) {
  return CATEGORY_KEYS.map((k) => {
    const c = r.categories[k];
    return [CATEGORY_LABELS[k], c.measured ? t(c.kg) : 'not measured', c.measured && r.totalKg ? `${Math.round((c.kg / r.totalKg) * 100)}%` : '', c.quality || ''];
  });
}

function methodNotes(d: Doc, r: V2Result) {
  d.heading('Method', 12);
  d.para(`EcobServe methodology engine ${r.engineVersion}, emission factor set ${r.factorSetVersion}${r.factorSetReviewed ? ' (sources reviewed)' : ' (pending source review)'}. Factors: UK DESNZ GHG conversion factors 2025, Ember/Energy Institute grid data via Our World in Data, Scarborough et al. 2023 (food), Carbon Trust 2021 (streaming). Values marked as EcobServe assumptions are not from a published source. Flights ${r.flights.radiativeForcingIncluded ? 'include' : 'exclude'} the high-altitude warming effect.`);
  d.para('This report is calculated from data supplied by the organiser and its suppliers. It is a planning-grade result unless a third-party verification is listed in this report.', 9, GREY);
  d.heading('Claims guidance', 12);
  d.para('Report the measured footprint and any reductions against a stated baseline. Do not describe the event as "carbon neutral", "climate neutral" or "net zero" on the basis of carbon credits; describe retired credits as a contribution, with their registry serials.', 9);
  if (r.factorsUsed.length) {
    d.heading('Emission factors used', 12);
    d.table(['Factor', 'kg CO2e / unit', 'Unit', 'Source'], r.factorsUsed.map((f) => [f.key, String(f.value), f.unit, `${f.source} (${f.year})`]), [38, 24, 24, 88]);
  }
}

/** P2-03: client-ready event report (PDF). */
export async function eventReportPdf(eventId: string, organizationId: string) {
  const ev = await loadEvent(eventId, organizationId);
  const measured = await latestFootprint(eventId, organizationId, 'measure');
  const plan = await latestFootprint(eventId, organizationId, 'plan');
  const main = measured || plan;
  if (!main) throw new ExportError('Save a Plan or Measure calculation for this event first', 404);
  const r = main.results;

  const d = new Doc();
  d.pdf.setFont('helvetica', 'bold').setFontSize(20).setTextColor(...TEAL).text(ascii(ev.name), d.left, d.y); d.y += 9;
  d.para(`${ev.organization_name}${ev.client_name ? ` for ${ev.client_name}` : ''} - ${[dateStr(ev.start_date), dateStr(ev.end_date)].filter(Boolean).join(' to ')} - ${ev.location || ''} - ${ev.attendee_count || 0} attendees`, 10, GREY);
  d.para(r.mode === 'measure' ? 'Result type: measured (actual data).' : 'Result type: plan (forecast). A measured result has not been saved yet.', 10, GREY);

  d.heading('Summary');
  d.table(['Measure', 'Value'], [
    ['Total emissions', `${t(r.totalKg)} CO2e`],
    ['Per attendee', `${r.perAttendeeKg} kg CO2e`],
    ['Uncertainty range', `${t(r.dataQuality.lowKg)} - ${t(r.dataQuality.highKg)} (+/-${r.dataQuality.uncertaintyPct}%)`],
    ['Data quality score', `${r.dataQuality.score} / 100 (${r.dataQuality.primarySharePct}% from primary data)`],
    ['Categories measured', `${r.coverage.measured} of ${r.coverage.total}`],
    ['Waste diverted from landfill', r.waste.diversionRatePct !== null ? `${r.waste.diversionRatePct}%` : 'not measured'],
    ['Travel survey response rate', r.travel.surveyResponseRate !== null ? `${Math.round(r.travel.surveyResponseRate * 100)}%` : 'no survey'],
  ], [70, 104]);

  d.heading('Emissions by category');
  d.table(['Category', 'CO2e', 'Share', 'Data quality'], categoryRows(r), [70, 36, 26, 42]);

  d.heading('Scopes (GHG Protocol, organiser view)');
  d.table(['Scope', 'CO2e'], [
    ['Scope 1', t(r.scopes.scope1)],
    ['Scope 2 (location-based)', t(r.scopes.scope2LocationBased)],
    ['Scope 2 (market-based)', t(r.scopes.scope2MarketBased)],
    ['Scope 3', t(r.scopes.scope3)],
    ...Object.entries(r.scopes.scope3ByCategory).map(([k, v]) => [`  ${k}`, t(v)]),
  ], [120, 54]);
  d.para('For the client buying this event, the whole total is Scope 3 Category 1 (purchased goods and services).', 9, GREY);

  if (plan && measured) {
    d.heading('Plan vs actual');
    d.table(['Category', 'Plan', 'Actual', 'Change'], comparePlanToActual(plan.results, measured.results)
      .filter((c) => c.planKg !== null || c.actualKg !== null)
      .map((c) => [c.label, c.planKg !== null ? t(c.planKg) : '-', c.actualKg !== null ? t(c.actualKg) : '-', c.differencePct !== null ? `${c.differencePct > 0 ? '+' : ''}${c.differencePct}%` : '']), [70, 34, 34, 36]);
  }
  const credits = await query<any>(
    `SELECT p.tons_purchased, p.registry_retirement_serial, p.registry_retirement_url, p.retired_at, c.project_name, c.registry
       FROM offset_purchases p JOIN carbon_offsets c ON c.id = p.offset_id
      WHERE p.event_id = $1 AND p.organization_id = $2 AND p.status = 'retired' ORDER BY p.retired_at`,
    [eventId, organizationId]
  ).catch(() => []);
  if (credits.length) {
    d.heading('Climate contribution (retired credits)');
    d.para('These credits fund climate action outside the event. They are a contribution and do not reduce the measured footprint above.', 9, GREY);
    d.table(['Project', 'Registry', 't CO2e', 'Serial'], credits.map((c: any) => [c.project_name, c.registry, String(Number(c.tons_purchased)), c.registry_retirement_serial]), [58, 30, 18, 68]);
  }
  const verifications = await query<any>(
    'SELECT verifier_name, standard, assurance_level, statement_url, verified_on FROM event_verifications WHERE event_id = $1 ORDER BY verified_on DESC',
    [eventId]
  ).catch(() => []);
  d.heading('Verification', 12);
  if (verifications.length) {
    for (const v of verifications) d.para(`Verified by ${v.verifier_name} against ${v.standard} (${v.assurance_level} assurance) on ${dateStr(v.verified_on)}. Statement: ${v.statement_url}`, 9);
  } else {
    d.para('Not third-party verified.', 9, GREY);
  }

  if (r.targets.length) {
    d.heading('Targets');
    d.table(['Target', 'Target CO2e', 'Result', 'Met'], r.targets.map((x) => [x.category === 'total' ? 'Total' : CATEGORY_LABELS[x.category], t(x.targetKg), t(x.resultKg), x.met ? 'Yes' : 'No']), [70, 36, 36, 32]);
  }
  methodNotes(d, r);
  d.footer(ev.organization_name);
  return { buffer: d.buffer(), fileName: `ecobserve-report-${slug(ev.name)}.pdf` };
}

/** P2-06: bid / tender pack (PDF) from the latest Estimate or Plan. */
export async function bidPackPdf(eventId: string, organizationId: string) {
  const ev = await loadEvent(eventId, organizationId);
  const plan = await latestFootprint(eventId, organizationId, 'plan');
  const estimate = await latestFootprint(eventId, organizationId, 'estimate');
  const main = plan || estimate;
  if (!main) throw new ExportError('Save an Estimate or Plan calculation for this event first', 404);
  const r = main.results;

  const d = new Doc();
  d.pdf.setFont('helvetica', 'bold').setFontSize(18).setTextColor(...TEAL).text('Sustainability plan for your event', d.left, d.y); d.y += 8;
  d.para(`${ev.name}${ev.client_name ? ` - prepared for ${ev.client_name}` : ''} - by ${ev.organization_name}`, 11, GREY);

  d.heading('1. Expected footprint');
  d.para(`Based on our ${r.mode === 'plan' ? 'plan' : 'early estimate'}, the event is expected to emit about ${t(r.totalKg)} CO2e (${r.perAttendeeKg} kg per attendee), with a likely range of ${t(r.dataQuality.lowKg)} to ${t(r.dataQuality.highKg)}.`);
  d.table(['Category', 'Expected CO2e', 'Share', 'Basis'], categoryRows(r), [70, 36, 26, 42]);

  d.heading('2. Our targets');
  if (r.targets.length) {
    d.table(['Area', 'Target CO2e', 'Planned'], r.targets.map((x) => [x.category === 'total' ? 'Whole event' : CATEGORY_LABELS[x.category], t(x.targetKg), t(x.resultKg)]), [90, 42, 42]);
  } else {
    d.para('Targets per category will be agreed with you before the event. Set them in Plan mode to include them here.', 10, GREY);
  }

  d.heading('3. How we will measure');
  const plans: Record<string, string> = {
    energy: 'Metered electricity and generator fuel from the venue (supplier data request).',
    travel: 'Anonymous attendee travel survey linked from registration and on-site QR codes; response rate reported.',
    accommodation: 'Hotel room-nights from the survey and room-block data.',
    catering: 'Meals served by type, from the caterer.',
    materials: 'Weights of printed items, signage and stand materials, with reuse recorded.',
    freight: 'Tonnes and distance from logistics suppliers.',
    waste: 'Weighed waste by stream from the waste contractor; diversion rate reported.',
    water: 'Metered water from the venue.',
    digital: 'Streaming viewer-hours from the platform.',
  };
  d.table(['Category', 'Data we will collect'], CATEGORY_KEYS.map((k) => [CATEGORY_LABELS[k], plans[k]]), [50, 124]);

  d.heading('4. What you will receive');
  d.para('Within 30 days of the event: a measured footprint report with every emission factor and its source, plan vs actual by category, GHG Protocol scope breakdown (Scope 3 Category 1 for your organisation), VSME B3 and ISO 20121:2024 reporting tables, and a verifiable EcobServe certificate.');
  methodNotes(d, r);
  d.footer(ev.organization_name);
  return { buffer: d.buffer(), fileName: `ecobserve-bid-pack-${slug(ev.name)}.pdf` };
}
