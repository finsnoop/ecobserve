/** Integration: methodology v2 endpoints, public survey/supplier links, exports and API keys. */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';

const d = process.env.INTEGRATION === '1' ? describe : describe.skip;
let app: any; let pool: any; let redis: any;
let token: string; let orgId: string; let eventId: string;

const auth = (r: request.Test) => r.set('Authorization', `Bearer ${token}`).set('X-Organization-Id', orgId);

d('measurement, exports and API keys', () => {
  beforeAll(async () => {
    app = (await import('../../src/index')).default;
    pool = (await import('../../src/config/database')).pool;
    redis = (await import('../../src/config/redis')).redis;
    await redis.flushdb();
    const reg = await request(app).post('/api/auth/register').send({
      email: `mia-${randomUUID().slice(0, 8)}@example.test`, password: 'Correct-Horse-9-Battery!', firstName: 'Mia', lastName: 'Test', organizationName: 'Mia Events',
    });
    expect(reg.status, JSON.stringify(reg.body)).toBe(201);
    token = reg.body.accessToken; orgId = reg.body.organization.id;
    await pool.query("UPDATE organizations SET subscription_tier = 'enterprise', subscription_expires_at = NOW() + INTERVAL '30 days' WHERE id = $1", [orgId]);
    const ev = await auth(request(app).post('/api/events')).send({ name: 'Joburg Summit', eventType: 'conference', attendeeCount: 200, startDate: '2027-05-01' });
    expect(ev.status, JSON.stringify(ev.body)).toBe(201);
    eventId = ev.body.event.id;
  });
  afterAll(async () => { await pool?.end(); redis?.disconnect(); });

  it('saves plan and measure calculations and compares them', async () => {
    const base = { event: { country: 'ZA', days: 2, attendees: 200 }, catering: { meals: { vegetarian: 400 } } };
    const plan = await auth(request(app).post(`/api/measurement/events/${eventId}/footprints`)).send({ ...base, mode: 'plan', energy: { electricityKwh: 4000 } });
    expect(plan.status, JSON.stringify(plan.body)).toBe(201);
    const actual = await auth(request(app).post(`/api/measurement/events/${eventId}/footprints`)).send({ ...base, mode: 'measure', energy: { electricityKwh: 5000 } });
    expect(actual.status).toBe(201);
    expect(actual.body.results.categories.energy.kg).toBe(3495);
    const cmp = await auth(request(app).get(`/api/measurement/events/${eventId}/compare`));
    expect(cmp.status).toBe(200);
    expect(cmp.body.differenceKg).toBe(699);
    const bad = await auth(request(app).post(`/api/measurement/events/${eventId}/footprints`)).send({ mode: 'measure', event: { country: 'South Africa' } });
    expect(bad.status).toBe(400);
  });

  it('collects anonymous travel survey responses and scales them to attendance', async () => {
    const created = await auth(request(app).post(`/api/measurement/events/${eventId}/survey`));
    expect(created.status).toBe(201);
    const t = created.body.token;
    const pub = await request(app).get(`/api/public/surveys/${t}`);
    expect(pub.body.eventName).toBe('Joburg Summit');
    for (const r of [{ mode: 'car_petrol', oneWayKm: 20 }, { mode: 'flight_domestic', oneWayKm: 1300, hotelNights: 2, hotelCountry: 'ZA' }]) {
      expect((await request(app).post(`/api/public/surveys/${t}/responses`).send(r)).status).toBe(201);
    }
    expect((await request(app).post(`/api/public/surveys/${t}/responses`).send({ mode: 'teleport', oneWayKm: 1 })).status).toBe(400);
    const imp = await auth(request(app).post(`/api/measurement/events/${eventId}/survey/import`)).send({ csv: 'mode,one_way_km,hotel_nights\nbus,10,0\nbus,14,0\n' });
    expect(imp.body.imported).toBe(2);
    const sum = await auth(request(app).get(`/api/measurement/events/${eventId}/survey`));
    expect(sum.body.responses.attendees).toBe(4);
    expect(sum.body.scaleFactor).toBe(50); // 200 attendees / 4 responses
    const bus = sum.body.derived.travel.segments.find((s: any) => s.mode === 'bus');
    expect(bus.oneWayKm).toBe(12);
    expect(bus.people).toBe(100);
    expect(sum.body.derived.accommodation.stays[0]).toMatchObject({ country: 'ZA', roomNights: 100 });
    await auth(request(app).patch(`/api/measurement/events/${eventId}/survey`)).send({ isOpen: false });
    expect((await request(app).post(`/api/public/surveys/${t}/responses`).send({ mode: 'bus', oneWayKm: 5 })).status).toBe(410);
  });

  it('lets a supplier submit primary data through a link', async () => {
    const r = await auth(request(app).post(`/api/measurement/events/${eventId}/supplier-requests`)).send({ supplierName: 'Sandton Venue', supplierType: 'venue' });
    expect(r.status).toBe(201);
    const t = r.body.request.token;
    expect((await request(app).get(`/api/public/supplier-requests/${t}`)).body.organizationName).toBe('Mia Events');
    expect((await request(app).post(`/api/public/supplier-requests/${t}`).send({ electricityKwh: -1 })).status).toBe(400);
    expect((await request(app).post(`/api/public/supplier-requests/${t}`).send({ electricityKwh: 5200, dieselLitres: 120, wasteRecyclingKg: 80 })).status).toBe(200);
    const list = await auth(request(app).get(`/api/measurement/events/${eventId}/supplier-requests`));
    expect(list.body.requests[0].status).toBe('submitted');
    expect(list.body.requests[0].response.energy.electricityKwh).toBe(5200);
  });

  it('exports CSV, Excel and the reporting pack', async () => {
    const csv = await auth(request(app).get('/api/exports/events.csv'));
    expect(csv.status).toBe(200);
    expect(csv.text).toContain('Joburg Summit');
    const xlsx = await auth(request(app).get('/api/exports/events.xlsx')).buffer(true).parse((res, cb) => { const c: Buffer[] = []; res.on('data', (x: Buffer) => c.push(x)); res.on('end', () => cb(null, Buffer.concat(c))); });
    expect(xlsx.status).toBe(200);
    expect((xlsx.body as Buffer).subarray(0, 2).toString()).toBe('PK'); // zip container
    const pack = await auth(request(app).get(`/api/exports/events/${eventId}/report.xlsx`)).buffer(true).parse((res, cb) => { const c: Buffer[] = []; res.on('data', (x: Buffer) => c.push(x)); res.on('end', () => cb(null, Buffer.concat(c))); });
    expect(pack.status).toBe(200);
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(pack.body as Buffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(expect.arrayContaining(['Summary', 'GHG Protocol', 'VSME B3', 'ISO 20121 reporting', 'Emission factors', 'Plan vs actual']));
  });

  it('API keys: create, use within scope and allowed paths, revoke', async () => {
    const created = await auth(request(app).post('/api/settings/api-keys')).send({ name: 'Ticketing sync', scopes: ['events:read'] });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const key = created.body.secret as string;
    expect(key.startsWith('ek_live_')).toBe(true);
    const stored = await pool.query('SELECT key_hash FROM api_keys WHERE id = $1', [created.body.key.id]);
    expect(stored.rows[0].key_hash).not.toContain(key);

    const list = await request(app).get('/api/events').set('Authorization', `Bearer ${key}`);
    expect(list.status, JSON.stringify(list.body)).toBe(200);
    expect(list.body.events.some((e: any) => e.id === eventId)).toBe(true);
    // read-only key cannot write
    expect((await request(app).post('/api/events').set('Authorization', `Bearer ${key}`).send({ name: 'x' })).status).toBe(403);
    // keys cannot reach account endpoints
    expect((await request(app).get('/api/settings/export').set('Authorization', `Bearer ${key}`)).status).toBe(403);

    expect((await auth(request(app).delete(`/api/settings/api-keys/${created.body.key.id}`))).status).toBe(200);
    expect((await request(app).get('/api/events').set('Authorization', `Bearer ${key}`)).status).toBe(401);
  });

  it('targets, PDF report and bid pack', async () => {
    const plan = await auth(request(app).post(`/api/measurement/events/${eventId}/footprints`)).send({
      mode: 'plan', event: { country: 'ZA', days: 2, attendees: 200 }, energy: { electricityKwh: 4000 },
      targets: { energy: 3000, total: 2000 },
    });
    expect(plan.status).toBe(201);
    const targets = plan.body.results.targets;
    expect(targets.find((x: any) => x.category === 'energy').met).toBe(true);
    expect(targets.find((x: any) => x.category === 'total').met).toBe(false);
    const pdf = (path: string) => auth(request(app).get(path)).buffer(true).parse((res, cb) => { const c: Buffer[] = []; res.on('data', (x: Buffer) => c.push(x)); res.on('end', () => cb(null, Buffer.concat(c))); });
    const bid = await pdf(`/api/measurement/events/${eventId}/bid-pack.pdf`);
    expect(bid.status).toBe(200);
    expect((bid.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    const report = await pdf(`/api/exports/events/${eventId}/report.pdf`);
    expect(report.status).toBe(200);
    expect((report.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
  });

  it('client workspaces: assign, export by client, read-only share link', async () => {
    const c = await auth(request(app).post('/api/clients')).send({ name: 'Acme Bank' });
    expect(c.status, JSON.stringify(c.body)).toBe(201);
    const clientId = c.body.client.id;
    expect((await auth(request(app).put(`/api/clients/events/${eventId}`)).send({ clientId })).status).toBe(200);
    const ev = await auth(request(app).get(`/api/clients/${clientId}/events`));
    expect(ev.body.events.map((e: any) => e.id)).toContain(eventId);
    const csv = await auth(request(app).get(`/api/exports/events.csv?clientId=${clientId}`));
    expect(csv.text).toContain('Joburg Summit');
    const link = await auth(request(app).post(`/api/clients/${clientId}/share-link`));
    const pub = await request(app).get(`/api/public/clients/${link.body.token}`);
    expect(pub.status).toBe(200);
    expect(pub.body.clientName).toBe('Acme Bank');
    expect(JSON.stringify(pub.body)).not.toContain('@');
    await auth(request(app).delete(`/api/clients/${clientId}/share-link`));
    expect((await request(app).get(`/api/public/clients/${link.body.token}`)).status).toBe(404);
  });
});
