/* Certificate PDF layout shared by the app (download) and the server (issued certificates). */
import { jsPDF } from 'jspdf';

/**
 * Green Score Certificate as a vector A4-landscape PDF.
 * Mirrors the design at /sample-certificate (pastel teal / olive / mustard on cream).
 * Uses jsPDF's built-in fonts, so text must stay within WinAnsi (write "CO2e", "-", not "CO₂e", "−").
 */

export interface CertificateMetric { label: string; value: string; sub: string; color: string }
export interface CertificateSlice { label: string; share: number; color: string }

export interface CertificatePdfData {
  eventName: string;
  organisation?: string;
  detailLine?: string;          // e.g. "450 attendees · Cape Town · 12-14 Oct 2026"
  issued: string;               // formatted date
  reference?: string;           // server-issued certificate number, when there is one
  verifyUrl?: string;           // only for server-issued certificates
  score: number;
  tier: string;
  tierSummary: string;
  /** Measured (v2) certificates: the score is data quality, and the wording says so. */
  measured?: boolean;
  metrics: CertificateMetric[]; // up to 4
  breakdown: CertificateSlice[];
}

export const CERT_COLORS = {
  ink: '#1f2a2b', ink2: '#344243', muted: '#5f6b6b', soft: '#8a9493', line: '#d8d8d0', paper: '#fdfbf6',
  teal700: '#2d6e6a', teal500: '#5aa9a2', teal300: '#9ed4ce', teal200: '#bfe3df',
  olive500: '#969c5a', olive200: '#dadcb5', mustard500: '#ddb04a', mustard700: '#94701a', mustard200: '#f5e1a3',
};

const hex = (h: string): [number, number, number] => {
  const n = parseInt(h.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: string, b: string, t: number): [number, number, number] => {
  const [r1, g1, b1] = hex(a); const [r2, g2, b2] = hex(b);
  return [r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t].map(Math.round) as [number, number, number];
};
/** Keep text within the standard PDF font character set. */
const safe = (s: string) => s.replace(/₂/g, '2').replace(/[−–—]/g, '-').replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '');

export function buildCertificatePdf(d: CertificatePdfData): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = 297, H = 210, C = CERT_COLORS;
  // jsPDF's GState constructor is missing from its type definitions.
  const GState = (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState;
  const gstate = (opacity: number) => new GState({ opacity }) as Parameters<typeof doc.setGState>[0];
  const fill = (c: string) => doc.setFillColor(...hex(c));
  const stroke = (c: string) => doc.setDrawColor(...hex(c));
  const text = (c: string) => doc.setTextColor(...hex(c));
  const mono = (size: number, c = C.soft) => { doc.setFont('courier', 'normal'); doc.setFontSize(size); text(c); };
  const sans = (size: number, style: 'normal' | 'bold' = 'normal', c = C.ink) => { doc.setFont('helvetica', style); doc.setFontSize(size); text(c); };

  // Paper and soft pastel corner light
  fill(C.paper); doc.rect(0, 0, W, H, 'F');
  const glow = (x: number, y: number, r: number, c: string) => {
    for (let i = 14; i >= 1; i--) {
      doc.setGState(gstate(0.035));
      fill(c); doc.circle(x, y, (r * i) / 14, 'F');
    }
    doc.setGState(gstate(1));
  };
  glow(0, 0, 95, C.teal200);
  glow(W, H, 105, C.mustard200);
  glow(W, 0, 70, C.olive200);

  // Frame
  stroke(C.line); doc.setLineWidth(0.35); doc.roundedRect(9, 9, W - 18, H - 18, 3, 3, 'S');

  // Brand: mark (dashed ring + rising bars) and wordmark
  stroke(C.teal700); doc.setLineWidth(0.5); doc.setLineDashPattern([0.9, 1.1], 0); doc.circle(26, 26, 5.2, 'S'); doc.setLineDashPattern([], 0);
  fill(C.teal700);
  [[23.4, 27, 1.2, 2], [25.4, 25.4, 1.2, 3.6], [27.4, 23.6, 1.2, 5.4]].forEach(([x, y, w, h]) => doc.roundedRect(x, y, w, h, 0.3, 0.3, 'F'));
  doc.setFont('helvetica', 'bold'); doc.setFontSize(15); text(C.ink); doc.text('eco', 34, 28.2);
  let x = 34 + doc.getTextWidth('eco');
  doc.setFont('times', 'italic'); text(C.mustard700); doc.text('b', x + 0.2, 28.2); x += doc.getTextWidth('b') + 0.4;
  doc.setFont('helvetica', 'normal'); text(C.ink); doc.text('serve', x, 28.2);

  // Reference + issue date (top right)
  const right = W - 22;
  const meta: [string, string][] = d.reference ? [['CERTIFICATE NO.', d.reference], ['ISSUED', d.issued]] : [['ISSUED', d.issued]];
  let mx = right;
  meta.slice().reverse().forEach(([k, v]) => {
    mono(9.5, C.ink); const vw = doc.getTextWidth(safe(v));
    mono(6.5); const kw = doc.getTextWidth(k);
    const w = Math.max(vw, kw);
    mono(6.5); doc.text(k, mx, 22, { align: 'right' });
    mono(9.5, C.ink); doc.text(safe(v), mx, 27.5, { align: 'right' });
    mx -= w + 10;
  });

  // Kicker, title, award
  mono(8, C.teal700); doc.text(d.measured ? 'MEASURED FOOTPRINT CERTIFICATE' : 'GREEN SCORE CERTIFICATE', 22, 50, { charSpace: 0.6 });
  doc.setFont('times', 'italic'); text(C.ink);
  let titleSize = 44; doc.setFontSize(titleSize);
  const title = safe(d.eventName || 'Untitled event');
  while (doc.getTextWidth(title) > 185 && titleSize > 22) { titleSize -= 2; doc.setFontSize(titleSize); }
  doc.text(title, 21, 68);

  sans(11.5, 'normal', C.ink2);
  const award = d.organisation
    ? `Awarded to ${safe(d.organisation)} for measuring, reducing and reporting the environmental impact of this event.`
    : 'Awarded for measuring, reducing and reporting the environmental impact of this event.';
  const awardLines = doc.splitTextToSize(award, 175);
  doc.text(awardLines, 22, 80);
  if (d.detailLine) { sans(9.5, 'normal', C.muted); doc.text(safe(d.detailLine), 22, 80 + awardLines.length * 5.6 + 2); }

  // Score ring
  const cx = 246, cy = 66, r = 21;
  stroke('#e7e6df'); doc.setLineWidth(3.6); doc.circle(cx, cy, r, 'S');
  const steps = Math.max(1, Math.round((d.score / 100) * 120));
  doc.setLineCap('round');
  for (let i = 0; i < steps; i++) {
    const a1 = -Math.PI / 2 + (i / 120) * Math.PI * 2;
    const a2 = -Math.PI / 2 + ((i + 1) / 120) * Math.PI * 2;
    doc.setDrawColor(...mix(C.olive500, C.teal500, i / 120));
    doc.line(cx + r * Math.cos(a1), cy + r * Math.sin(a1), cx + r * Math.cos(a2), cy + r * Math.sin(a2));
  }
  doc.setLineCap('butt');
  sans(30, 'bold', C.ink); doc.text(String(d.score), cx, cy + 3, { align: 'center' });
  sans(8, 'normal', C.muted); doc.text('/ 100', cx, cy + 9, { align: 'center' });
  const pill = d.measured ? 'Data quality' : `${d.tier} tier`;
  sans(9, 'bold', C.ink); const pw = doc.getTextWidth(pill) + 8;
  fill('#e6e8ea'); doc.roundedRect(cx - pw / 2, cy + r + 5, pw, 6.5, 3.2, 3.2, 'F');
  doc.text(pill, cx, cy + r + 9.6, { align: 'center' });
  sans(7.5, 'normal', C.muted);
  doc.text(doc.splitTextToSize(safe(d.tierSummary), 52), cx, cy + r + 16, { align: 'center' });

  // Metrics row
  const top = 123, bottom = 152, left = 22, width = W - 44;
  stroke(C.line); doc.setLineWidth(0.3); doc.line(left, top, left + width, top); doc.line(left, bottom, left + width, bottom);
  const metrics = d.metrics.slice(0, 4);
  const colW = width / Math.max(metrics.length, 1);
  metrics.forEach((m, i) => {
    const mx0 = left + i * colW + (i ? 6 : 0);
    if (i) { stroke(C.line); doc.line(left + i * colW, top, left + i * colW, bottom); }
    fill(m.color); doc.circle(mx0 + 1.2, top + 6.3, 1.1, 'F');
    sans(8, 'normal', C.muted); doc.text(safe(m.label), mx0 + 4, top + 7.2);
    sans(19, 'bold', C.ink); doc.text(safe(m.value), mx0, top + 17.5);
    sans(7.5, 'normal', C.muted); doc.text(safe(m.sub), mx0, top + 23.5);
  });

  // Category breakdown
  const total = d.breakdown.reduce((s, b) => s + b.share, 0) || 1;
  let bx = left; const bw = 92, by = 160;
  d.breakdown.forEach((b) => {
    const w = (b.share / total) * bw;
    if (w > 0.2) { fill(b.color); doc.rect(bx, by, Math.max(w - 0.6, 0.2), 2.6, 'F'); }
    bx += w;
  });
  let lx = left + bw + 8;
  d.breakdown.forEach((b) => {
    const label = safe(b.label); const pct = `${Math.round((b.share / total) * 100)}%`;
    fill(b.color); doc.circle(lx + 1, by + 1.3, 1, 'F');
    sans(7.5, 'normal', C.muted); doc.text(label, lx + 3.2, by + 2.3);
    const lw = doc.getTextWidth(label);
    sans(7.5, 'bold', C.ink); doc.text(pct, lx + 3.2 + lw + 1.3, by + 2.3);
    lx += 3.2 + lw + 1.3 + doc.getTextWidth(pct) + 7;
  });

  // Footer: methodology, verification, signature
  sans(6.8, 'normal', C.muted);
  const note = d.measured
    ? 'Footprint of the event as delivered, calculated by EcobServe from activity data supplied by the organiser with the sourced emission factors named in the methodology (DESNZ 2025, Our World in Data, Scarborough et al. 2023). The score is data quality: the share of the footprint resting on primary data. Not a third-party verified audit.'
    : 'Quick estimate calculated by EcobServe from data supplied by the organiser, using EcobServe default assumptions (methodology section 1). Score compared with EcobServe reference bands. A planning-grade estimate, not a third-party verified audit.';
  doc.text(doc.splitTextToSize(note, 118), left, 176);
  if (d.verifyUrl) {
    mono(6.3); doc.text('VERIFY THIS CERTIFICATE', 150, 178.5);
    mono(7.6, C.teal700); doc.text(safe(d.verifyUrl), 150, 183.5);
  } else {
    mono(6.3); doc.text('SELF-ASSESSED', 150, 178.5);
    sans(7.2, 'normal', C.muted); doc.text('Not registered for online verification', 150, 183.5);
  }
  doc.setFont('times', 'italic'); doc.setFontSize(17); text(C.ink2); doc.text('EcobServe', W - 52, 180, { align: 'center' });
  stroke('#9aa0a0'); doc.setLineWidth(0.3); doc.line(W - 76, 182.5, W - 28, 182.5);
  mono(6.3); doc.text('ISSUED BY ECOBSERVE', W - 52, 187, { align: 'center' });

  doc.setProperties({ title: `${d.measured ? 'Footprint' : 'Green Score'} Certificate - ${title}`, subject: `EcobServe ${d.measured ? 'Footprint' : 'Green Score'} Certificate`, creator: 'EcobServe' });
  return doc;
}

export function downloadCertificatePdf(d: CertificatePdfData, fileName: string) {
  buildCertificatePdf(d).save(fileName);
}
