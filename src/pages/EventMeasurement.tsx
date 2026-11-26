import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { eventsApi, measurementApi, clientsApi, downloadAuthenticated } from '@/services/api';
import {
  calculateFootprintV2, V2Inputs, Mode, DataQuality, CATEGORY_KEYS, CATEGORY_LABELS, TravelMode,
} from '@shared/footprint-v2';
import { FACTOR_SET, GRID_COUNTRIES } from '@shared/factors';
import CreditContributions from '@/components/ecobserve/CreditContributions';
import AppShell from '@/components/app/AppShell';
import { Badge, Button, Card, Field, Notice, PageHeader, Tabs } from '@/components/app/ui';
import { AlertTriangle, CheckCircle2, Copy, Download, ExternalLink, FileSpreadsheet, FileText, Plus, Radio, Save, Trash2 } from 'lucide-react';

/**
 * Detailed measurement for one event (methodology v2): Estimate → Plan → Measure,
 * attendee travel survey, supplier data requests, plan vs actual, and the reporting pack.
 */

type Seg = NonNullable<V2Inputs['travel']>['segments'][number];
type Stay = NonNullable<V2Inputs['accommodation']>['stays'][number];
type Item = NonNullable<V2Inputs['materials']>['items'][number];
type Leg = NonNullable<V2Inputs['freight']>['legs'][number];
type Stream = NonNullable<V2Inputs['waste']>['streams'][number];

const TRAVEL_MODES = Object.keys(FACTOR_SET.travel).concat('car_electric') as TravelMode[];
const MATERIALS = Object.keys(FACTOR_SET.material);
const WASTE = Object.keys(FACTOR_SET.waste);
const MEALS = ['beef', 'other_meat', 'fish', 'vegetarian', 'vegan'] as const;
const MEAL_LABELS: Record<string, string> = { beef: 'Meat-heavy', other_meat: 'Mixed with meat', fish: 'Fish', vegetarian: 'Vegetarian', vegan: 'Vegan' };
const label = (s: string) => s.replace(/_/g, ' ');
const fmt = (kg: number) => (kg >= 1000 ? `${(kg / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })} t` : `${Math.round(kg).toLocaleString()} kg`);

const emptyInputs = (mode: Mode, attendees: number, country: string): V2Inputs => ({
  mode,
  event: { country, days: 1, attendees, venueType: 'indoor', organiserControlsVenue: false, includeRadiativeForcing: true },
  energy: {}, travel: { segments: [] }, accommodation: { stays: [] }, catering: { meals: {}, drinks: {} },
  materials: { items: [] }, freight: { legs: [] }, waste: { streams: [] }, water: {}, digital: {},
});

const Num: React.FC<{ value: number | undefined; onChange: (v: number | undefined) => void; label: string; unit?: string; className?: string; width?: number }> = ({ value, onChange, label: l, unit, className, width }) => (
  <Field label={`${l}${unit ? ` (${unit})` : ''}`} className={className}>
    <input inputMode="decimal" value={value ?? ''} style={width ? { width } : undefined} className="app-input num"
      onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ''); onChange(v === '' ? undefined : Number(v)); }} />
  </Field>
);

const Quality: React.FC<{ value?: DataQuality; onChange: (q: DataQuality | undefined) => void }> = ({ value, onChange }) => (
  <select value={value || ''} onChange={(e) => onChange((e.target.value || undefined) as DataQuality | undefined)} className="app-select" aria-label="Data quality">
    <option value="">Quality: automatic</option>
    <option value="primary">Primary (metered / invoiced)</option>
    <option value="secondary">Secondary (supplier averages)</option>
    <option value="estimate">Estimate</option>
  </select>
);

const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }> = ({ label: l, children, ...rest }) => {
  const el = <select className="app-select" {...rest}>{children}</select>;
  return l ? <Field label={l}>{el}</Field> : el;
};

function Rows<T>({ rows, onChange, blank, render, addLabel = 'Add row', empty }: { rows: T[]; onChange: (r: T[]) => void; blank: T; render: (row: T, set: (patch: Partial<T>) => void) => React.ReactNode; addLabel?: string; empty?: string }) {
  return (
    <div className="app-rows">
      {rows.length === 0 && empty && <p className="app-muted app-small">{empty}</p>}
      {rows.map((row, i) => (
        <div key={i} className="app-row">
          {render(row, (patch) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r))))}
          <Button size="sm" variant="ghost" className="app-row__remove" aria-label="Remove row" onClick={() => onChange(rows.filter((_, j) => j !== i))}><Trash2 aria-hidden="true" /></Button>
        </div>
      ))}
      <div><Button size="sm" variant="secondary" onClick={() => onChange([...rows, { ...blank }])}><Plus aria-hidden="true" />{addLabel}</Button></div>
    </div>
  );
}

const CATEGORY_COLORS = ['#2f4f3a', '#6f8e66', '#8f9459', '#b89c6c', '#c4c592', '#b4c8aa', '#5a5f31', '#7a6440', '#cfdcc8'];

const EventMeasurement: React.FC = () => {
  const { eventId = '' } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, isLoading } = useAuth();
  const [event, setEvent] = useState<any>(null);
  const [inputs, setInputs] = useState<V2Inputs | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [compare, setCompare] = useState<any>(null);
  const [survey, setSurvey] = useState<any>(null);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [csv, setCsv] = useState('');
  const [eb, setEb] = useState({ token: '', eventbriteEventId: '', modeQuestion: 'How will you travel to the event?', distanceQuestion: 'Roughly how far is your journey, one way, in km?', nightsQuestion: 'How many hotel nights will you stay?' });
  const [newSupplier, setNewSupplier] = useState({ supplierName: '', supplierType: 'venue', message: '' });
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [clients, setClients] = useState<any[] | null>(null);
  const [live, setLive] = useState(false);
  const [tab, setTab] = useState<'inputs' | 'collect' | 'reports'>('inputs');


  const reload = useCallback(async () => {
    const [h, c, s, sr] = await Promise.all([
      measurementApi.list(eventId), measurementApi.compare(eventId), measurementApi.surveySummary(eventId), measurementApi.listSupplierRequests(eventId),
    ]);
    if (h.data) setHistory(h.data.footprints);
    setCompare(c.data || null);
    setSurvey(s.data?.survey ? s.data : null);
    if (sr.data) setSuppliers(sr.data.requests);
    if (h.error && /tier/i.test(h.error)) setError('Detailed measurement is available on the Planner plan and above.');
  }, [eventId]);
  // Live mode during the event: refresh survey and supplier data every 30 seconds.
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => { reload(); }, 30000);
    return () => clearInterval(id);
  }, [live, reload]);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) { navigate(`/login?redirect=/events/${eventId}/measure`); return; }
    eventsApi.getById(eventId).then(async (r) => {
      if (!r.data) { setError(r.error || 'Event not found'); return; }
      setEvent(r.data.event);
      const h = await measurementApi.list(eventId);
      const latest = h.data?.footprints?.[0];
      if (latest) {
        const f = await measurementApi.get(latest.id);
        if (f.data) { setInputs(f.data.footprint.inputs); }
      } else {
        setInputs(emptyInputs('estimate', r.data.event.attendee_count || 100, r.data.event.country_code || 'ZA'));
      }
      reload();
      clientsApi.list().then((c) => setClients(c.data ? c.data.clients : null));
    });
  }, [eventId, isAuthenticated, isLoading, navigate, reload]);

  const result = useMemo(() => (inputs ? calculateFootprintV2(inputs) : null), [inputs]);
  const set = <K extends keyof V2Inputs>(key: K, value: V2Inputs[K]) => setInputs((p) => (p ? { ...p, [key]: value } : p));

  const save = async () => {
    if (!inputs) return;
    setSaving(true); setError(null); setMessage(null);
    const r = await measurementApi.save(eventId, inputs);
    setSaving(false);
    if (r.error) setError(r.error);
    else { setMessage(`${label(inputs.mode)} calculation saved.`); reload(); }
  };

  const surveyUrl = survey?.survey?.token ? `${window.location.origin}/survey/${survey.survey.token}` : '';
  const applySurvey = () => {
    if (!survey?.derived || !inputs) return;
    setInputs({ ...inputs, travel: { ...survey.derived.travel, quality: undefined }, accommodation: survey.derived.accommodation });
    setMessage('Travel and accommodation filled from the survey. Review, then save.');
  };

  const applySupplier = (resp: any) => {
    if (!inputs || !resp) return;
    const e = resp.energy || {};
    const w = resp.waste || {};
    const meals = Object.fromEntries(Object.entries(resp.catering?.meals || {}).filter(([, v]) => v !== undefined && v !== null));
    const streams: Stream[] = Object.entries(w).filter(([, v]) => typeof v === 'number').map(([treatment, kg]) => ({ treatment, kg: kg as number }));
    setInputs({
      ...inputs,
      energy: { ...inputs.energy, ...Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined && v !== null)), renewableEvidence: false, quality: 'primary' },
      ...(Object.keys(meals).length ? { catering: { ...inputs.catering, meals: { ...inputs.catering?.meals, ...meals }, quality: 'primary' as DataQuality } } : {}),
      ...(streams.length ? { waste: { streams: [...(inputs.waste?.streams || []), ...streams], quality: 'primary' as DataQuality } } : {}),
      ...(resp.water?.m3 ? { water: { m3: resp.water.m3, quality: 'primary' as DataQuality } } : {}),
      ...(resp.freight?.tonnes && resp.freight?.km ? { freight: { legs: [...(inputs.freight?.legs || []), { mode: resp.freight.mode || 'hgv', tonnes: resp.freight.tonnes, km: resp.freight.km }], quality: 'primary' as DataQuality } } : {}),
    });
    setMessage('Supplier data merged and tagged as primary. Review, then save.');
  };

  const download = async (path: string, file: string, gated?: string) => {
    const err = await downloadAuthenticated(path, file);
    if (err) setError(gated && /tier/i.test(err) ? gated : err);
  };
  const copy = (text: string) => { navigator.clipboard.writeText(text); setMessage('Link copied.'); };

  if (error && !event) {
    return (
      <AppShell active="myevents" title="Detailed measurement">
        <Card><Notice tone="amber" icon={AlertTriangle}>{error}</Notice><div style={{ marginTop: 12 }}><Link className="app-link" to="/#myevents">Back to events</Link></div></Card>
      </AppShell>
    );
  }
  if (!event || !inputs || !result) return <AppShell active="myevents" title="Detailed measurement"><div aria-busy="true" className="app-muted">Loading…</div></AppShell>;

  const measuredKg = history.find((h) => h.mode === 'measure') ? Number(history.find((h) => h.mode === 'measure').total_kg) : null;
  const pendingSuppliers = suppliers.filter((s) => s.status === 'submitted').length;
  const catTotal = CATEGORY_KEYS.reduce((sum, k) => sum + (result.categories[k].measured ? result.categories[k].kg : 0), 0);

  return (
    <AppShell active="myevents" title={event.name}>
      <PageHeader
        crumbs={[{ label: 'Events', to: '/#myevents' }, { label: 'Detailed measurement' }]}
        title={event.name}
        description={`Methodology v2 · factor set ${FACTOR_SET.version}${FACTOR_SET.reviewed ? '' : ' (pending source review)'}${event.location ? ` · ${event.location}` : ''}`}
        actions={
          <div className="app-seg" role="group" aria-label="Calculation mode">
            {(['estimate', 'plan', 'measure'] as Mode[]).map((m) => (
              <button key={m} type="button" aria-pressed={inputs.mode === m} onClick={() => set('mode', m)}>
                {m === 'estimate' ? 'Estimate (bid)' : m === 'plan' ? 'Plan (forecast)' : 'Measure (actuals)'}
              </button>
            ))}
          </div>
        }
      />

      {(message || error) && (
        <div style={{ marginBottom: 16 }}>
          {message && <Notice icon={CheckCircle2}>{message}</Notice>}
          {error && <div style={{ marginTop: message ? 8 : 0 }}><Notice tone="amber" icon={AlertTriangle}>{error}</Notice></div>}
        </div>
      )}

      <div className="app-split">
        <div style={{ minWidth: 0 }}>
          <Tabs
            label="Measurement sections"
            value={tab}
            onChange={(t) => setTab(t as typeof tab)}
            tabs={[
              { id: 'inputs', label: 'Inputs' },
              { id: 'collect', label: 'Data collection', badge: pendingSuppliers ? <Badge tone="accent">{pendingSuppliers}</Badge> : undefined },
              { id: 'reports', label: 'Reports & sharing' },
            ]}
          />

          <div id="panel-inputs" role="tabpanel" aria-labelledby="tab-inputs" hidden={tab !== 'inputs'} className="app-stack">
            <Card title="Event" description="Where, how long and how many people">
              <div className="app-form-grid">
                <Select label="Country" value={inputs.event.country} onChange={(e) => set('event', { ...inputs.event, country: e.target.value })}>
                  {GRID_COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
                <Num label="Days" value={inputs.event.days} onChange={(v) => set('event', { ...inputs.event, days: v || 1 })} />
                <Num label="Attendees" value={inputs.event.attendees} onChange={(v) => set('event', { ...inputs.event, attendees: v || 1 })} />
                <Select label="Venue type" value={inputs.event.venueType} onChange={(e) => set('event', { ...inputs.event, venueType: e.target.value as any })}>
                  <option value="indoor">Indoor</option><option value="outdoor">Outdoor</option><option value="hybrid">Hybrid</option><option value="virtual">Virtual</option>
                </Select>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, marginTop: 16 }}>
                <label className="app-check"><input type="checkbox" checked={!!inputs.event.organiserControlsVenue} onChange={(e) => set('event', { ...inputs.event, organiserControlsVenue: e.target.checked })} /> We operate this venue (Scope 1/2)</label>
                <label className="app-check"><input type="checkbox" checked={inputs.event.includeRadiativeForcing !== false} onChange={(e) => set('event', { ...inputs.event, includeRadiativeForcing: e.target.checked })} /> Include high-altitude warming effect of flights</label>
              </div>
            </Card>

            <Card title="Venue energy" description="Metered electricity is best; floor area gives an estimate" actions={<Quality value={inputs.energy?.quality} onChange={(q) => set('energy', { ...inputs.energy, quality: q })} />}>
              <div className="app-form-grid">
                <Num label="Electricity" unit="kWh" value={inputs.energy?.electricityKwh} onChange={(v) => set('energy', { ...inputs.energy, electricityKwh: v })} />
                <Num label="…or floor area" unit="m²" value={inputs.energy?.floorAreaM2} onChange={(v) => set('energy', { ...inputs.energy, floorAreaM2: v })} />
                <Num label="Hours per day" value={inputs.energy?.hoursPerDay} onChange={(v) => set('energy', { ...inputs.energy, hoursPerDay: v })} />
                <Num label="Generator diesel" unit="L" value={inputs.energy?.dieselLitres} onChange={(v) => set('energy', { ...inputs.energy, dieselLitres: v })} />
                <Num label="LPG" unit="L" value={inputs.energy?.lpgLitres} onChange={(v) => set('energy', { ...inputs.energy, lpgLitres: v })} />
                <Num label="Natural gas" unit="kWh" value={inputs.energy?.gasKwh} onChange={(v) => set('energy', { ...inputs.energy, gasKwh: v })} />
                <Num label="Certified renewable share" unit="%" value={inputs.energy?.renewableSharePct} onChange={(v) => set('energy', { ...inputs.energy, renewableSharePct: v })} />
                <label className="app-check" style={{ alignSelf: 'end', paddingBottom: 8 }}><input type="checkbox" checked={!!inputs.energy?.renewableEvidence} onChange={(e) => set('energy', { ...inputs.energy, renewableEvidence: e.target.checked })} /> We hold certificates (REC/I-REC)</label>
              </div>
            </Card>

            <Card title="Travel" description="Usually the largest category. A survey fills this for you." actions={<Quality value={inputs.travel?.quality} onChange={(q) => set('travel', { ...inputs.travel!, quality: q })} />}>
              <Rows<Seg> rows={inputs.travel?.segments || []} onChange={(segments) => set('travel', { ...inputs.travel, segments })}
                addLabel="Add travel group" empty="No travel yet. Add groups by mode, or collect it with the attendee survey."
                blank={{ group: 'attendee', mode: 'car_unknown', oneWayKm: 20, people: 10 }}
                render={(r, s) => (<>
                  <Select label="Who" value={r.group} onChange={(e) => s({ group: e.target.value as any })}><option value="attendee">Attendees</option><option value="staff">Staff</option></Select>
                  <Select label="Mode" value={r.mode} onChange={(e) => s({ mode: e.target.value as TravelMode })}>{TRAVEL_MODES.map((m) => <option key={m} value={m}>{label(m)}</option>)}</Select>
                  <Num width={90} label="People" value={r.people} onChange={(v) => s({ people: v || 0 })} />
                  <Num width={110} label="One way" unit="km" value={r.oneWayKm} onChange={(v) => s({ oneWayKm: v || 0 })} />
                  <label className="app-check" style={{ paddingBottom: 8 }}><input type="checkbox" checked={r.returnTrip !== false} onChange={(e) => s({ returnTrip: e.target.checked })} /> Return</label>
                </>)} />
              {inputs.travel?.surveyResponseRate !== undefined && <p className="app-muted app-small" style={{ marginTop: 10 }}>From survey, response rate {Math.round((inputs.travel.surveyResponseRate || 0) * 100)}%.</p>}
            </Card>

            <Card title="Accommodation" actions={<Quality value={inputs.accommodation?.quality} onChange={(q) => set('accommodation', { ...inputs.accommodation!, quality: q })} />}>
              <Rows<Stay> rows={inputs.accommodation?.stays || []} onChange={(stays) => set('accommodation', { ...inputs.accommodation, stays })}
                addLabel="Add hotel stays" empty="No hotel nights recorded."
                blank={{ group: 'attendee', country: inputs.event.country, roomNights: 10 }}
                render={(r, s) => (<>
                  <Select label="Who" value={r.group} onChange={(e) => s({ group: e.target.value as any })}><option value="attendee">Attendees</option><option value="staff">Staff</option></Select>
                  <Field label="Country"><input value={r.country} maxLength={2} onChange={(e) => s({ country: e.target.value.toUpperCase() })} className="app-input" style={{ width: 70, textTransform: 'uppercase' }} aria-label="Hotel country" /></Field>
                  <Num width={130} label="Room-nights" value={r.roomNights} onChange={(v) => s({ roomNights: v || 0 })} />
                </>)} />
            </Card>

            <Card title="Food & drink" description="Number of meals served, by menu type" actions={<Quality value={inputs.catering?.quality} onChange={(q) => set('catering', { ...inputs.catering, quality: q })} />}>
              <div className="app-form-grid app-form-grid--5">
                {MEALS.map((m) => <Num key={m} label={`${MEAL_LABELS[m]} meals`} value={inputs.catering?.meals?.[m]} onChange={(v) => set('catering', { ...inputs.catering, meals: { ...inputs.catering?.meals, [m]: v } })} />)}
              </div>
            </Card>

            <Card title="Materials, stands & merchandise" actions={<Quality value={inputs.materials?.quality} onChange={(q) => set('materials', { ...inputs.materials!, quality: q })} />}>
              <Rows<Item> rows={inputs.materials?.items || []} onChange={(items) => set('materials', { ...inputs.materials, items })}
                addLabel="Add item" empty="No materials recorded."
                blank={{ material: 'paper', kg: 10, expectedUses: 1 }}
                render={(r, s) => (<>
                  <Field label="What"><input value={r.label || ''} onChange={(e) => s({ label: e.target.value })} placeholder="e.g. stand panels" className="app-input" style={{ width: 180 }} /></Field>
                  <Select label="Material" value={r.material} onChange={(e) => s({ material: e.target.value })}>{MATERIALS.map((m) => <option key={m} value={m}>{label(m)}</option>)}</Select>
                  <Num width={100} label="Weight" unit="kg" value={r.kg} onChange={(v) => s({ kg: v || 0 })} />
                  <Num width={110} label="Expected uses" value={r.expectedUses} onChange={(v) => s({ expectedUses: v })} />
                </>)} />
            </Card>

            <Card title="Freight & logistics" actions={<Quality value={inputs.freight?.quality} onChange={(q) => set('freight', { ...inputs.freight!, quality: q })} />}>
              <Rows<Leg> rows={inputs.freight?.legs || []} onChange={(legs) => set('freight', { ...inputs.freight, legs })}
                addLabel="Add freight leg" empty="No freight recorded."
                blank={{ mode: 'hgv', tonnes: 1, km: 50 }}
                render={(r, s) => (<>
                  <Select label="Mode" value={r.mode} onChange={(e) => s({ mode: e.target.value as any })}>{Object.keys(FACTOR_SET.freight).map((m) => <option key={m} value={m}>{m}</option>)}</Select>
                  <Num width={100} label="Tonnes" value={r.tonnes} onChange={(v) => s({ tonnes: v || 0 })} />
                  <Num width={110} label="Distance" unit="km" value={r.km} onChange={(v) => s({ km: v || 0 })} />
                </>)} />
            </Card>

            <Card title="Waste" actions={<Quality value={inputs.waste?.quality} onChange={(q) => set('waste', { ...inputs.waste!, quality: q })} />}>
              <Rows<Stream> rows={inputs.waste?.streams || []} onChange={(streams) => set('waste', { ...inputs.waste, streams })}
                addLabel="Add waste stream" empty="No waste recorded."
                blank={{ treatment: 'recycling', kg: 10 }}
                render={(r, s) => (<>
                  <Select label="Treatment" value={r.treatment} onChange={(e) => s({ treatment: e.target.value })}>{WASTE.map((w) => <option key={w} value={w}>{label(w)}</option>)}</Select>
                  <Num width={110} label="Weight" unit="kg" value={r.kg} onChange={(v) => s({ kg: v || 0 })} />
                </>)} />
            </Card>

            <div className="app-grid app-grid--2">
              <Card title="Water"><Num label="Water used" unit="m³" value={inputs.water?.m3} onChange={(v) => set('water', { ...inputs.water, m3: v })} /></Card>
              <Card title="Digital & streaming"><Num label="Viewer-hours" value={inputs.digital?.viewerHours} onChange={(v) => set('digital', { ...inputs.digital, viewerHours: v })} /></Card>
            </div>

            {inputs.mode !== 'measure' && (
              <Card title="Targets" description="Optional maximum kg CO₂e per category or for the whole event. Targets appear in the bid pack and in plan vs actual.">
                <div className="app-form-grid app-form-grid--5">
                  <Num label="Whole event" unit="kg" value={inputs.targets?.total} onChange={(v) => set('targets', { ...inputs.targets, total: v })} />
                  {CATEGORY_KEYS.map((k) => (
                    <Num key={k} label={CATEGORY_LABELS[k]} unit="kg" value={inputs.targets?.[k]} onChange={(v) => set('targets', { ...inputs.targets, [k]: v })} />
                  ))}
                </div>
              </Card>
            )}
          </div>

          <div id="panel-collect" role="tabpanel" aria-labelledby="tab-collect" hidden={tab !== 'collect'} className="app-stack">
            <Card title="Attendee travel survey" description="An anonymous link for attendees. Answers fill Travel and Accommodation.">
              {!survey ? (
                <Button variant="primary" onClick={async () => { const r = await measurementApi.createSurvey(eventId); if (r.error) setError(r.error); reload(); }}>Create survey link</Button>
              ) : (
                <div className="app-stack" style={{ gap: 14 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <input readOnly value={surveyUrl} className="app-input" style={{ flex: '1 1 260px', minWidth: 0 }} aria-label="Survey link" />
                    <Button onClick={() => copy(surveyUrl)}><Copy aria-hidden="true" />Copy</Button>
                    <Button onClick={async () => { await measurementApi.setSurveyOpen(eventId, !survey.survey.isOpen); reload(); }}>{survey.survey.isOpen ? 'Close survey' : 'Reopen'}</Button>
                    <a className="app-btn app-btn--secondary" href={`/live/${survey.survey.token}`} target="_blank" rel="noopener noreferrer"><Radio aria-hidden="true" />Venue live screen</a>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <Badge tone={survey.survey.isOpen ? 'accent' : 'outline'}>{survey.survey.isOpen ? 'Open' : 'Closed'}</Badge>
                    <span>
                      {survey.responses.attendees} attendee and {survey.responses.staff} staff responses
                      {survey.responseRate !== null && ` · ${Math.round(survey.responseRate * 100)}% of ${survey.expectedAttendees} attendees`}
                      {survey.scaleFactor > 1 && ` · scaled ×${survey.scaleFactor} to full attendance`}
                    </span>
                  </div>
                  <div><Button variant="primary" disabled={!survey.responses.attendees && !survey.responses.staff} onClick={() => { applySurvey(); setTab('inputs'); }}>Use survey data</Button></div>
                  <details>
                    <summary>Import from a spreadsheet (CSV)</summary>
                    <p className="app-muted app-small">Columns: mode, one_way_km, return_trip, car_occupancy, hotel_nights, hotel_country, group. Modes as in the survey (e.g. car_petrol, flight_domestic).</p>
                    <textarea value={csv} onChange={(e) => setCsv(e.target.value)} rows={4} placeholder={'mode,one_way_km,hotel_nights\ncar_petrol,25,0\nflight_domestic,1300,2'} className="app-textarea mono" style={{ marginTop: 8, fontSize: 12 }} aria-label="CSV rows" />
                    <Button style={{ marginTop: 8 }} onClick={async () => { const r = await measurementApi.importSurvey(eventId, csv); if (r.error) setError(r.error); else { setMessage(`Imported ${r.data!.imported} rows.`); setCsv(''); reload(); } }}>Import</Button>
                  </details>
                  <details>
                    <summary>Import from Eventbrite</summary>
                    <p className="app-muted app-small">Add these questions to your Eventbrite registration form, then paste your Eventbrite private token (Account settings → Developer links → API keys). The token is used for this import only and is not stored. Only the answers are read, never names or emails.</p>
                    <div className="app-grid app-grid--2" style={{ marginTop: 10, gap: 10 }}>
                      <input value={eb.token} onChange={(e) => setEb({ ...eb, token: e.target.value.trim() })} placeholder="Private token" type="password" autoComplete="off" className="app-input" aria-label="Eventbrite private token" />
                      <input value={eb.eventbriteEventId} onChange={(e) => setEb({ ...eb, eventbriteEventId: e.target.value.replace(/\D/g, '') })} placeholder="Eventbrite event ID (number in the URL)" className="app-input" aria-label="Eventbrite event ID" />
                      <input value={eb.modeQuestion} onChange={(e) => setEb({ ...eb, modeQuestion: e.target.value })} aria-label="Travel mode question" className="app-input" />
                      <input value={eb.distanceQuestion} onChange={(e) => setEb({ ...eb, distanceQuestion: e.target.value })} aria-label="Distance question" className="app-input" />
                      <input value={eb.nightsQuestion} onChange={(e) => setEb({ ...eb, nightsQuestion: e.target.value })} aria-label="Hotel nights question" className="app-input" />
                    </div>
                    <Button style={{ marginTop: 10 }} disabled={!eb.token || !eb.eventbriteEventId} onClick={async () => { const r = await measurementApi.importEventbrite(eventId, eb); if (r.error) setError(r.error); else { setMessage(`Eventbrite: ${r.data!.imported} of ${r.data!.attendees} attendees imported${r.data!.skipped ? `, ${r.data!.skipped} skipped (answer unclear)` : ''}.`); setEb({ ...eb, token: '' }); reload(); } }}>Import from Eventbrite</Button>
                  </details>
                </div>
              )}
            </Card>

            <Card title="Supplier data requests" description="Secure links for your venue, caterer and other suppliers to send their actual figures." flush>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 10, padding: 20, borderBottom: suppliers.length ? '1px solid var(--app-line)' : undefined }}>
                <Field label="Supplier"><input value={newSupplier.supplierName} onChange={(e) => setNewSupplier({ ...newSupplier, supplierName: e.target.value })} className="app-input" style={{ width: 220 }} /></Field>
                <Select label="Type" value={newSupplier.supplierType} onChange={(e) => setNewSupplier({ ...newSupplier, supplierType: e.target.value })}>
                  {['venue', 'caterer', 'production', 'logistics', 'waste', 'other'].map((t) => <option key={t} value={t}>{t}</option>)}
                </Select>
                <Button variant="primary" disabled={!newSupplier.supplierName.trim()} onClick={async () => { const r = await measurementApi.createSupplierRequest(eventId, newSupplier); if (r.error) setError(r.error); else { setNewSupplier({ supplierName: '', supplierType: 'venue', message: '' }); reload(); } }}>Create request link</Button>
              </div>
              {suppliers.length > 0 && (
                <ul className="app-list">
                  {suppliers.map((s) => {
                    const url = `${window.location.origin}/supplier-data/${s.token}`;
                    return (
                      <li key={s.id} style={{ flexWrap: 'wrap' }}>
                        <div style={{ flex: 1, minWidth: 160 }}>
                          <div style={{ fontWeight: 600 }}>{s.supplier_name}</div>
                          <div className="app-muted app-small" style={{ textTransform: 'capitalize' }}>{s.supplier_type}</div>
                        </div>
                        <Badge tone={s.status === 'submitted' ? 'accent' : s.status === 'cancelled' ? 'outline' : 'amber'}>{s.status}</Badge>
                        {s.status === 'pending' && <Button size="sm" onClick={() => copy(url)}><Copy aria-hidden="true" />Copy link</Button>}
                        {s.status === 'submitted' && <Button size="sm" variant="primary" onClick={() => { applySupplier(s.response); setTab('inputs'); }}>Use data</Button>}
                        {s.status !== 'cancelled' && <Button size="sm" variant="ghost" onClick={async () => { await measurementApi.cancelSupplierRequest(s.id); reload(); }}>Cancel</Button>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>

          <div id="panel-reports" role="tabpanel" aria-labelledby="tab-reports" hidden={tab !== 'reports'} className="app-stack">
            <Card title="Reports" description="Every factor and its source is listed. Planning-grade, not third-party verified." flush>
              <ul className="app-list">
                <li><FileSpreadsheet size={18} color="var(--app-accent)" aria-hidden="true" /><div style={{ flex: 1 }}><div style={{ fontWeight: 600 }}>Reporting pack</div><div className="app-muted app-small">GHG Protocol, VSME and ISO 20121 tables (Excel)</div></div>
                  <Button size="sm" onClick={() => download(`/exports/events/${eventId}/report.xlsx`, 'ecobserve-report.xlsx', 'The reporting pack is available on Impact Leader and above.')}><Download aria-hidden="true" />Download reporting pack (Excel)</Button></li>
                <li><FileText size={18} color="var(--app-accent)" aria-hidden="true" /><div style={{ flex: 1 }}><div style={{ fontWeight: 600 }}>Client report</div><div className="app-muted app-small">A branded summary for your client (PDF)</div></div>
                  <Button size="sm" onClick={() => download(`/exports/events/${eventId}/report.pdf`, 'ecobserve-report.pdf', 'The PDF report is available on Impact Leader and above.')}><Download aria-hidden="true" />Download client report (PDF)</Button></li>
                <li><FileText size={18} color="var(--app-accent)" aria-hidden="true" /><div style={{ flex: 1 }}><div style={{ fontWeight: 600 }}>Bid pack</div><div className="app-muted app-small">Estimate or plan with targets, for proposals (PDF)</div></div>
                  <Button size="sm" onClick={() => download(`/measurement/events/${eventId}/bid-pack.pdf`, 'ecobserve-bid-pack.pdf')}><Download aria-hidden="true" />Download bid pack (PDF)</Button></li>
              </ul>
            </Card>

            {clients && (
              <Card title="Client" description="Assign this event to a client to include it in their share link.">
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                  <Select label="Client" defaultValue={event.client_id || ''} onChange={async (e) => { const r = await clientsApi.assignEvent(eventId, e.target.value || null); if (r.error) setError(r.error); else setMessage('Client updated.'); }}>
                    <option value="">No client</option>
                    {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                  <Link className="app-link" to="/clients" style={{ paddingBottom: 8 }}>Manage clients <ExternalLink size={12} aria-hidden="true" style={{ display: 'inline' }} /></Link>
                </div>
              </Card>
            )}

            {compare && (
              <Card title="Plan vs actual" description={`Plan ${fmt(compare.plan.totalKg)} → actual ${fmt(compare.actual.totalKg)} (${compare.differenceKg >= 0 ? '+' : ''}${fmt(compare.differenceKg)})`} flush>
                <table className="app-table">
                  <thead><tr><th>Category</th><th className="r">Plan</th><th className="r">Actual</th><th className="r">Change</th></tr></thead>
                  <tbody>
                    {compare.categories.filter((c: any) => c.planKg !== null || c.actualKg !== null).map((c: any) => (
                      <tr key={c.category}>
                        <td>{c.label}</td>
                        <td className="r num">{c.planKg !== null ? fmt(c.planKg) : '–'}</td>
                        <td className="r num">{c.actualKg !== null ? fmt(c.actualKg) : '–'}</td>
                        <td className="r num" style={{ color: c.differencePct > 0 ? 'var(--app-red)' : 'var(--app-accent)' }}>{c.differencePct !== null ? `${c.differencePct > 0 ? '+' : ''}${c.differencePct}%` : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            )}

            <Card title="Climate contribution (carbon credits)">
              <CreditContributions eventId={eventId} measuredKg={measuredKg} />
            </Card>

            {history.length > 0 && (
              <Card title="Saved calculations" description="Open one to load its inputs." flush>
                <table className="app-table">
                  <thead><tr><th>Mode</th><th>Saved</th><th className="r">Total</th><th className="r hide-sm">Quality</th><th aria-label="Actions" /></tr></thead>
                  <tbody>
                    {history.slice(0, 10).map((h) => (
                      <tr key={h.id}>
                        <td><Badge tone={h.mode === 'measure' ? 'accent' : h.mode === 'plan' ? 'olive' : 'amber'}>{label(h.mode)}</Badge></td>
                        <td>{new Date(h.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</td>
                        <td className="r num">{fmt(Number(h.total_kg))}</td>
                        <td className="r num hide-sm">{h.data_quality_score ?? '—'}</td>
                        <td className="r"><Button size="sm" variant="ghost" onClick={async () => { const f = await measurementApi.get(h.id); if (f.data) { setInputs(f.data.footprint.inputs); setTab('inputs'); } }}>Load</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            )}
          </div>
        </div>

        <aside aria-label="Result">
          <Card title="Result" description="Updates as you type" actions={<Badge tone={inputs.mode === 'measure' ? 'accent' : inputs.mode === 'plan' ? 'olive' : 'amber'}>{label(inputs.mode)}</Badge>}>
            <div className="app-stat__value" style={{ marginTop: 0, fontSize: 34 }}>{fmt(result.totalKg)} <small>CO₂e</small></div>
            <p className="app-muted app-small" style={{ marginTop: 4 }}>{result.perAttendeeKg} kg per attendee · range {fmt(result.dataQuality.lowKg)}–{fmt(result.dataQuality.highKg)}</p>
            {catTotal > 0 && (
              <div className="app-bar" aria-hidden="true">
                {CATEGORY_KEYS.map((k, i) => result.categories[k].measured && result.categories[k].kg > 0 ? <span key={k} style={{ width: `${(result.categories[k].kg / catTotal) * 100}%`, background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} /> : null)}
              </div>
            )}
            <div className="app-mini">
              <div><strong>{result.dataQuality.score}</strong>data quality</div>
              <div><strong>{result.coverage.measured}/{result.coverage.total}</strong>categories</div>
              <div><strong>{result.greenScore}</strong>green score</div>
            </div>
            <table className="app-kv" style={{ marginTop: 14 }}>
              <tbody>
                {CATEGORY_KEYS.map((k, i) => (
                  <tr key={k}>
                    <td><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, marginRight: 8, background: result.categories[k].measured ? CATEGORY_COLORS[i % CATEGORY_COLORS.length] : 'var(--app-line-2)' }} />{CATEGORY_LABELS[k]}</td>
                    <td>{result.categories[k].measured ? fmt(result.categories[k].kg) : <span style={{ color: 'var(--app-soft)' }}>not measured</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="app-muted app-small" style={{ marginTop: 10 }}>Scope 1 {fmt(result.scopes.scope1)} · Scope 2 {fmt(result.scopes.scope2LocationBased)} · Scope 3 {fmt(result.scopes.scope3)}</p>
            {result.warnings.map((w) => <p key={w} className="app-small" style={{ marginTop: 8, color: 'var(--app-amber)' }}>{w}</p>)}
            <Button variant="primary" onClick={save} disabled={saving} style={{ width: '100%', marginTop: 16, height: 40 }}><Save aria-hidden="true" />{saving ? 'Saving…' : `Save ${label(inputs.mode)} calculation`}</Button>
            <label className="app-check" style={{ marginTop: 12, fontSize: 12 }}><input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} /> Live mode (refresh data every 30 s)</label>
          </Card>
        </aside>
      </div>

      {/* Small screens: the total and the save button stay in reach while editing. */}
      <div className="app-resultbar-spacer" aria-hidden="true" />
      <div className="app-resultbar">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="app-muted app-small">{label(inputs.mode)} · quality {result.dataQuality.score}</div>
          <strong>{fmt(result.totalKg)}</strong> <span className="app-muted app-small">CO₂e</span>
        </div>
        <Button variant="primary" onClick={save} disabled={saving} title={`Save ${label(inputs.mode)} calculation`}><Save aria-hidden="true" />{saving ? 'Saving…' : 'Save'}</Button>
      </div>
    </AppShell>
  );
};

export default EventMeasurement;
