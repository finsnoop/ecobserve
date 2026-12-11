import ExcelJS from 'exceljs';
import { query } from '../config/database';
import { isUuid } from '../utils/ownership';

/**
 * ISO 20121:2024 management-system records (production plan P3-02).
 * EcobServe helps organise the evidence; certification is granted only by an accredited body.
 */
export const KINDS = ['policy', 'issue', 'stakeholder', 'objective', 'evidence', 'audit', 'review', 'lesson', 'legacy'] as const;
export type Kind = (typeof KINDS)[number];

/** What each record type supports in ISO 20121:2024 (high-level clause references). */
export const CHECKLIST: Array<{ kind: Kind; clause: string; requirement: string; minimum: number }> = [
  { kind: 'issue', clause: '4 Context', requirement: 'Sustainability issues identified and evaluated, including climate, human and child rights, digital responsibility and wellbeing', minimum: 3 },
  { kind: 'stakeholder', clause: '4 Context', requirement: 'Interested parties and their needs identified', minimum: 2 },
  { kind: 'policy', clause: '5 Leadership', requirement: 'Sustainable development policy approved by top management', minimum: 1 },
  { kind: 'objective', clause: '6 Planning', requirement: 'Measurable sustainability objectives with owners and dates', minimum: 1 },
  { kind: 'evidence', clause: '7–8 Support and operation', requirement: 'Evidence of communication, supply chain management and operational controls', minimum: 1 },
  { kind: 'audit', clause: '9 Performance evaluation', requirement: 'Internal audit carried out', minimum: 1 },
  { kind: 'review', clause: '9 Performance evaluation', requirement: 'Management review held', minimum: 1 },
  { kind: 'lesson', clause: '9–10 Reporting and improvement', requirement: 'Lessons learnt recorded and reported', minimum: 1 },
  { kind: 'legacy', clause: '9 Reporting', requirement: 'Legacy reported where appropriate', minimum: 1 },
];

export class IsoError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

function clean(body: any) {
  const kind = String(body?.kind || '');
  if (!(KINDS as readonly string[]).includes(kind)) throw new IsoError(`kind must be one of ${KINDS.join(', ')}`);
  const title = String(body?.title || '').trim().slice(0, 300);
  if (!title) throw new IsoError('title is required');
  const status = ['open', 'in_progress', 'done', 'not_applicable'].includes(body?.status) ? body.status : 'open';
  const url = body?.evidenceUrl ? String(body.evidenceUrl).trim() : null;
  if (url && !/^https?:\/\//.test(url)) throw new IsoError('evidenceUrl must be a web link');
  const due = body?.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate) ? body.dueDate : null;
  return { kind, title, status, url, due, details: body?.details ? String(body.details).slice(0, 10000) : null, owner: body?.owner ? String(body.owner).slice(0, 200) : null, eventId: isUuid(body?.eventId) ? body.eventId : null };
}

export async function list(organizationId: string) {
  const records = await query<any>('SELECT * FROM iso20121_records WHERE organization_id = $1 ORDER BY kind, created_at', [organizationId]);
  const readiness = CHECKLIST.map((c) => {
    const done = records.filter((r) => r.kind === c.kind && r.status === 'done').length;
    return { ...c, done, met: done >= c.minimum };
  });
  return { records, readiness, metCount: readiness.filter((r) => r.met).length, total: readiness.length };
}

export async function create(organizationId: string, userId: string, body: any) {
  const c = clean(body);
  if (c.eventId) {
    const own = await query('SELECT 1 FROM events WHERE id = $1 AND organization_id = $2', [c.eventId, organizationId]);
    if (!own.length) throw new IsoError('Event not found', 404);
  }
  const rows = await query<any>(
    `INSERT INTO iso20121_records (organization_id, event_id, kind, title, details, status, owner, due_date, evidence_url, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
    [organizationId, c.eventId, c.kind, c.title, c.details, c.status, c.owner, c.due, c.url, userId]
  );
  return rows[0];
}

export async function update(organizationId: string, id: string, body: any) {
  if (!isUuid(id)) throw new IsoError('Record not found', 404);
  const c = clean(body);
  const rows = await query<any>(
    `UPDATE iso20121_records SET kind = $3, title = $4, details = $5, status = $6, owner = $7, due_date = $8, evidence_url = $9, updated_at = NOW()
      WHERE id = $1 AND organization_id = $2 RETURNING *`,
    [id, organizationId, c.kind, c.title, c.details, c.status, c.owner, c.due, c.url]
  );
  if (!rows[0]) throw new IsoError('Record not found', 404);
  return rows[0];
}

export async function remove(organizationId: string, id: string) {
  if (!isUuid(id)) throw new IsoError('Record not found', 404);
  await query('DELETE FROM iso20121_records WHERE id = $1 AND organization_id = $2', [id, organizationId]);
}

/** Evidence pack workbook for a certification body. */
export async function evidencePack(organizationId: string): Promise<Buffer> {
  const { records, readiness } = await list(organizationId);
  const org = (await query<any>('SELECT name FROM organizations WHERE id = $1', [organizationId]))[0];
  const wb = new ExcelJS.Workbook();
  wb.creator = 'EcobServe';
  const r = wb.addWorksheet('Readiness');
  r.columns = [{ header: 'ISO 20121:2024', key: 'c', width: 26 }, { header: 'Requirement', key: 'q', width: 80 }, { header: 'Records done', key: 'd', width: 14 }, { header: 'Status', key: 's', width: 12 }];
  readiness.forEach((x) => r.addRow({ c: x.clause, q: x.requirement, d: x.done, s: x.met ? 'Ready' : 'Missing' }));
  r.addRow({});
  r.addRow({ q: `${org?.name || 'Organisation'} – prepared with EcobServe. Certification is granted only by an accredited certification body.` });
  const safe = (v: unknown) => (typeof v === 'string' && /^[=+\-@]/.test(v) ? `'${v}` : v);
  const w = wb.addWorksheet('Records');
  w.columns = [
    { header: 'Type', key: 'kind', width: 14 }, { header: 'Title', key: 'title', width: 50 }, { header: 'Status', key: 'status', width: 14 },
    { header: 'Owner', key: 'owner', width: 20 }, { header: 'Due', key: 'due', width: 12 }, { header: 'Evidence', key: 'url', width: 40 }, { header: 'Details', key: 'details', width: 80 },
  ];
  records.forEach((x: any) => w.addRow({ kind: x.kind, title: safe(x.title), status: x.status, owner: safe(x.owner), due: x.due_date ? new Date(x.due_date).toISOString().slice(0, 10) : '', url: x.evidence_url, details: safe(x.details) }));
  [r, w].forEach((ws) => { ws.getRow(1).font = { bold: true }; });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
