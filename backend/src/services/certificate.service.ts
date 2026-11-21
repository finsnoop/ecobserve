import crypto from 'crypto';
import { query } from '../config/database';
import { config } from '../config';
import { logger } from '../utils/logger';
import { calculateFootprint, getScoreTier, FootprintInputs } from '../utils/footprint';
import { buildCertificatePdf, CERT_COLORS, CertificatePdfData } from '../utils/certificatePdf';
import { isUuid } from '../utils/ownership';

/**
 * Green Score Certificates.
 *
 * Every figure on a certificate is recomputed on the server from the event's stored
 * calculator inputs (never taken from the request), and a snapshot is stored in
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
  breakdown: { venue: number; fnb: number; transport: number; materials: number };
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

/** Issue a certificate for an event owned by the organization. */
export async function generateCertificate(eventId: unknown, organizationId: string): Promise<PublicCertificate & { verifyUrl: string }> {
  if (!isUuid(eventId)) throw new CertificateError('Event not found', 404);

  const rows = await query(
    `SELECT e.name AS event_name, e.location, e.start_date, e.end_date, o.name AS organization_name, ecd.*
       FROM events e
       JOIN organizations o ON o.id = e.organization_id
       LEFT JOIN event_carbon_data ecd ON ecd.event_id = e.id
      WHERE e.id = $1 AND e.organization_id = $2 AND e.deleted_at IS NULL`,
    [eventId, organizationId]
  );
  if (rows.length === 0) throw new CertificateError('Event not found', 404);
  const r = rows[0];
  if (!r.venue_type) throw new CertificateError('Save a footprint calculation for this event before issuing a certificate', 422);

  const inputs: FootprintInputs = {
    venue: { type: r.venue_type, size: r.venue_size, duration: Number(r.venue_duration), energySource: r.venue_energy_source },
    fnb: { guests: Number(r.fnb_guests), mealType: r.fnb_meal_type, beverages: r.fnb_beverages, catering: r.fnb_catering },
    transport: { attendees: Number(r.transport_attendees), avgDistance: Number(r.transport_avg_distance), transportMode: r.transport_mode, shuttleService: !!r.transport_shuttle_service },
    materials: { printedMaterials: r.materials_printed, decorations: r.materials_decorations, swagBags: !!r.materials_swag_bags, digitalAlternatives: !!r.materials_digital_alternatives },
  };
  const result = calculateFootprint(inputs);
  const tier = getScoreTier(result.greenScore);

  const snapshot: CertificateSnapshot = {
    eventName: r.event_name,
    organizationName: r.organization_name,
    location: r.location || null,
    startDate: r.start_date ? new Date(r.start_date).toISOString().slice(0, 10) : null,
    endDate: r.end_date ? new Date(r.end_date).toISOString().slice(0, 10) : null,
    attendees: result.attendees,
    tier: tier.name,
    tierSummary: tier.summary,
    breakdown: result.breakdown,
  };

  // Retry on the (astronomically unlikely) chance of a number collision.
  for (let attempt = 0; attempt < 3; attempt++) {
    const certificateNumber = newCertificateNumber();
    try {
      const inserted = await query(
        `INSERT INTO certificates (event_id, organization_id, certificate_number, sustainability_score,
                                   carbon_footprint_kg, water_usage_liters, waste_generated_kg, pdf_url, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NULL, $8)
         RETURNING issued_date`,
        [eventId, organizationId, certificateNumber, result.greenScore, result.carbonKg, result.waterLiters, result.wasteKg, JSON.stringify(snapshot)]
      );
      logger.info(`Certificate issued: ${certificateNumber}`);
      return {
        certificateNumber,
        issuedDate: new Date(inserted[0].issued_date).toISOString(),
        score: result.greenScore,
        carbonKg: result.carbonKg,
        waterLiters: result.waterLiters,
        wasteKg: result.wasteKg,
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
    metrics: [
      { label: 'Carbon', value: cert.carbonKg >= 1000 ? `${fmt(cert.carbonKg / 1000, 1)} t` : `${fmt(cert.carbonKg)} kg`, sub: ['CO2e', per(cert.carbonKg, 'kg')].filter(Boolean).join(' · '), color: CERT_COLORS.olive500 },
      ...(cert.waterLiters != null ? [{ label: 'Water', value: `${fmt(cert.waterLiters)} L`, sub: per(cert.waterLiters, 'L'), color: CERT_COLORS.teal500 }] : []),
      ...(cert.wasteKg != null ? [{ label: 'Waste', value: cert.wasteKg >= 1000 ? `${fmt(cert.wasteKg / 1000, 1)} t` : `${fmt(cert.wasteKg)} kg`, sub: per(cert.wasteKg, 'kg'), color: CERT_COLORS.mustard500 }] : []),
    ],
    breakdown: [
      { label: 'Travel', share: s.breakdown.transport, color: CERT_COLORS.teal500 },
      { label: 'Catering', share: s.breakdown.fnb, color: CERT_COLORS.mustard500 },
      { label: 'Venue energy', share: s.breakdown.venue, color: CERT_COLORS.olive500 },
      { label: 'Materials', share: s.breakdown.materials, color: CERT_COLORS.teal300 },
    ],
  };
  return Buffer.from(buildCertificatePdf(data).output('arraybuffer'));
}
