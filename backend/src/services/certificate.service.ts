import crypto from 'crypto';
import { query } from '../config/database';
import { config } from '../config';
import { logger } from '../utils/logger';
import { calculateFootprintV2, CATEGORY_KEYS, CATEGORY_LABELS, type V2Inputs, type CategoryKey } from '../shared/footprint-v2';
import { buildCertificatePdf, CERT_COLORS, CertificatePdfData } from '../utils/certificatePdf';
import { isUuid } from '../utils/ownership';

/**
 * Footprint certificates.
 *
 * Issued only from a Measure (actuals) calculation. Every figure is recomputed on the server
 * from the stored inputs with the sourced v2 engine (never taken from the request). The big
 * number on the certificate is the data-quality score (how much of the footprint rests on
 * primary data), not a rating against invented bands. A snapshot is stored in
 * `certificates.metadata` so the public verification page shows exactly what was certified.
 * PDFs are generated on demand from that snapshot rather than written to disk.
 */

export class CertificateError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

interface CertificateSnapshot {
  eventName: string;
  organizationName: string;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  attendees: number;
  tier: string;
  tierSummary: string;
  /**
   * kg CO2e by category. Certificates issued before methodology v2 used the quick-estimate
   * keys (venue, fnb, transport, materials); newer ones use the v2 category keys.
   */
  breakdown: Partial<Record<CategoryKey | 'venue' | 'fnb' | 'transport' | 'materials', number>>;
  /** v2 certificates: what the figures rest on. */
  basis?: { mode: 'measure'; engineVersion: string; factorSetVersion: string; dataQualityScore: number; uncertaintyPct: number; perAttendeeKg: number };
}

export interface PublicCertificate {
  certificateNumber: string;
  issuedDate: string;
  score: number;
  carbonKg: number;
  waterLiters: number | null;
  wasteKg: number | null;
  snapshot: CertificateSnapshot;
}

const NUMBER_RE = /^ESC-\d{6}-[0-9A-F]{8}$/;

/** e.g. ESC-202610-7F3A9C21 (19 chars; fits VARCHAR(50)). */
function newCertificateNumber(now = new Date()): string {
  const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  return `ESC-${ym}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export function verifyUrlFor(certificateNumber: string): string {
  return `${config.frontendUrl.replace(/\/$/, '')}/verify/${certificateNumber}`;
}

/** Issue a certificate for an event owned by the organization, from its latest measured footprint. */
export async function generateCertificate(eventId: unknown, organizationId: string): Promise<PublicCertificate & { verifyUrl: string }> {
  if (!isUuid(eventId)) throw new CertificateError('Event not found', 404);

  const rows = await query(
    `SELECT e.name AS event_name, e.location, e.start_date, e.end_date, o.name AS organization_name
       FROM events e JOIN organizations o ON o.id = e.organization_id
      WHERE e.id = $1 AND e.organization_id = $2 AND e.deleted_at IS NULL`,
    [eventId, organizationId]
  );
  if (rows.length === 0) throw new CertificateError('Event not found', 404);
  const r = rows[0];

  // Certificates certify what happened: only a Measure (actuals) calculation qualifies.
  const fp = await query(
    `SELECT inputs FROM event_footprints WHERE event_id = $1 AND organization_id = $2 AND mode = 'measure'
      ORDER BY created_at DESC LIMIT 1`,
    [eventId, organizationId]
  );
  if (fp.length === 0) throw new CertificateError('Save a Measure (actuals) calculation for this event before issuing a certificate', 422);

  // Recompute from the stored inputs with the sourced engine; nothing comes from the request.
  const inputs = (typeof fp[0].inputs === 'string' ? JSON.parse(fp[0].inputs) : fp[0].inputs) as V2Inputs;
  const result = calculateFootprintV2({ ...inputs, mode: 'measure' });
  const dq = result.dataQuality;

  const snapshot: CertificateSnapshot = {
    eventName: r.event_name,
    organizationName: r.organization_name,
    location: r.location || null,
    startDate: r.start_date ? new Date(r.start_date).toISOString().slice(0, 10) : null,
    endDate: r.end_date ? new Date(r.end_date).toISOString().slice(0, 10) : null,
    attendees: Math.max(1, Math.round(Number(inputs.event?.attendees) || 1)),
    tier: 'Measured',
    tierSummary: `Data quality ${dq.score}/100 (${dq.primarySharePct}% from primary data), uncertainty ±${dq.uncertaintyPct}%. `
      + `Emission factors set ${result.factorSetVersion}; ${result.coverage.measured} of ${result.coverage.total} categories measured.`,
    breakdown: Object.fromEntries(CATEGORY_KEYS.map((k) => [k, result.categories[k].kg])) as CertificateSnapshot['breakdown'],
    basis: { mode: 'measure', engineVersion: result.engineVersion, factorSetVersion: result.factorSetVersion, dataQualityScore: dq.score, uncertaintyPct: dq.uncertaintyPct, perAttendeeKg: result.perAttendeeKg },
  };
  const waterLiters = result.water.m3 != null ? Math.round(result.water.m3 * 1000) : null;
  const wasteKg = result.waste.totalKg || null;
  const score = dq.score;

  // Retry on the (astronomically unlikely) chance of a number collision.
  for (let attempt = 0; attempt < 3; attempt++) {
    const certificateNumber = newCertificateNumber();
    try {
      const inserted = await query(
        `INSERT INTO certificates (event_id, organization_id, certificate_number, sustainability_score,
                                   carbon_footprint_kg, water_usage_liters, waste_generated_kg, pdf_url, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NULL, $8)
         RETURNING issued_date`,
        [eventId, organizationId, certificateNumber, score, result.totalKg, waterLiters, wasteKg, JSON.stringify(snapshot)]
      );
      logger.info(`Certificate issued: ${certificateNumber}`);
      return {
        certificateNumber,
        issuedDate: new Date(inserted[0].issued_date).toISOString(),
        score,
        carbonKg: result.totalKg,
        waterLiters,
        wasteKg,
        snapshot,
        verifyUrl: verifyUrlFor(certificateNumber),
      };
    } catch (error: any) {
      if (error?.code === '23505') continue; // unique violation on certificate_number
      logger.error('Failed to issue certificate:', error);
      throw new CertificateError('Certificate generation failed', 500);
    }
  }
  throw new CertificateError('Certificate generation failed', 500);
}

function toPublic(row: any): PublicCertificate {
  const meta = typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata;
  return {
    certificateNumber: row.certificate_number,
    issuedDate: new Date(row.issued_date).toISOString(),
    score: Number(row.sustainability_score),
    carbonKg: Number(row.carbon_footprint_kg),
    waterLiters: row.water_usage_liters == null ? null : Number(row.water_usage_liters),
    wasteKg: row.waste_generated_kg == null ? null : Number(row.waste_generated_kg),
    snapshot: meta,
  };
}

/** Latest certificate for an event, scoped to the organization. */
export async function getCertificateByEventId(eventId: unknown, organizationId: string): Promise<PublicCertificate | null> {
  if (!isUuid(eventId)) return null;
  const rows = await query(
    `SELECT * FROM certificates WHERE event_id = $1 AND organization_id = $2 AND metadata IS NOT NULL
      ORDER BY created_at DESC LIMIT 1`,
    [eventId, organizationId]
  );
  return rows[0] ? toPublic(rows[0]) : null;
}

/** Public lookup used by the verification page. Returns only what is printed on the certificate. */
export async function verifyCertificate(certificateNumber: unknown): Promise<PublicCertificate | null> {
  if (typeof certificateNumber !== 'string' || !NUMBER_RE.test(certificateNumber)) return null;
  const rows = await query(
    'SELECT * FROM certificates WHERE certificate_number = $1 AND metadata IS NOT NULL LIMIT 1',
    [certificateNumber]
  );
  return rows[0] ? toPublic(rows[0]) : null;
}

const fmt = (n: number, digits = 0) => n.toLocaleString('en-GB', { maximumFractionDigits: digits });
const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const SLICE_COLORS = [CERT_COLORS.teal500, CERT_COLORS.mustard500, CERT_COLORS.olive500, CERT_COLORS.teal300];
const LEGACY_LABELS: Record<string, string> = { transport: 'Travel', fnb: 'Catering', venue: 'Venue energy', materials: 'Materials' };

/** Largest categories first; anything beyond the top three is grouped as "Other". */
function breakdownSlices(b: CertificateSnapshot['breakdown']) {
  const entries = Object.entries(b).filter(([, v]) => Number(v) > 0).sort((x, y) => Number(y[1]) - Number(x[1]));
  const top = entries.slice(0, 3).map(([k, v]) => ({ label: (CATEGORY_LABELS as Record<string, string>)[k] || LEGACY_LABELS[k] || k, share: Number(v) }));
  const rest = entries.slice(3).reduce((t, [, v]) => t + Number(v), 0);
  return [...top, ...(rest > 0 ? [{ label: 'Other', share: rest }] : [])].map((x, i) => ({ ...x, color: SLICE_COLORS[i] }));
}

/** Render the certificate PDF from the stored snapshot. */
export function renderCertificatePdf(cert: PublicCertificate): Buffer {
  const s = cert.snapshot;
  const per = (v: number | null, unit: string) => (v != null && s.attendees > 0 ? `${fmt(v / s.attendees, 1)} ${unit} per attendee` : '');
  const dates = s.startDate ? [longDate(s.startDate), s.endDate && s.endDate !== s.startDate ? longDate(s.endDate) : null].filter(Boolean).join(' - ') : null;
  const data: CertificatePdfData = {
    eventName: s.eventName,
    organisation: s.organizationName,
    detailLine: [s.attendees ? `${s.attendees.toLocaleString('en-GB')} attendees` : null, s.location, dates].filter(Boolean).join(' · '),
    issued: longDate(cert.issuedDate),
    reference: cert.certificateNumber,
    verifyUrl: verifyUrlFor(cert.certificateNumber).replace(/^https?:\/\//, ''),
    score: cert.score,
    tier: s.tier,
    tierSummary: s.tierSummary,
    measured: s.basis?.mode === 'measure',
    metrics: [
      { label: 'Carbon', value: cert.carbonKg >= 1000 ? `${fmt(cert.carbonKg / 1000, 1)} t` : `${fmt(cert.carbonKg)} kg`, sub: ['CO2e', per(cert.carbonKg, 'kg')].filter(Boolean).join(' · '), color: CERT_COLORS.olive500 },
      ...(cert.waterLiters != null ? [{ label: 'Water', value: `${fmt(cert.waterLiters)} L`, sub: per(cert.waterLiters, 'L'), color: CERT_COLORS.teal500 }] : []),
      ...(cert.wasteKg != null ? [{ label: 'Waste', value: cert.wasteKg >= 1000 ? `${fmt(cert.wasteKg / 1000, 1)} t` : `${fmt(cert.wasteKg)} kg`, sub: per(cert.wasteKg, 'kg'), color: CERT_COLORS.mustard500 }] : []),
    ],
    breakdown: breakdownSlices(s.breakdown),
  };
  return Buffer.from(buildCertificatePdf(data).output('arraybuffer'));
}
