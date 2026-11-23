import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { eventsApi, measurementApi, clientsApi, downloadAuthenticated } from '@/services/api';
import {
  calculateFootprintV2, V2Inputs, Mode, DataQuality, CATEGORY_KEYS, CATEGORY_LABELS, TravelMode,
} from '@shared/footprint-v2';
import { FACTOR_SET, GRID_COUNTRIES } from '@shared/factors';
import CreditContributions from '@/components/ecobserve/CreditContributions';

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

const Num: React.FC<{ value: number | undefined; onChange: (v: number | undefined) => void; label: string; unit?: string; className?: string }> = ({ value, onChange, label: l, unit, className }) => (
  <label className={`block ${className || ''}`}>
    <span className="text-xs text-gray-600">{l}{unit ? ` (${unit})` : ''}</span>
    <input inputMode="decimal" value={value ?? ''} onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ''); onChange(v === '' ? undefined : Number(v)); }}
      className="mt-0.5 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
  </label>
);

const Quality: React.FC<{ value?: DataQuality; onChange: (q: DataQuality | undefined) => void }> = ({ value, onChange }) => (
  <select value={value || ''} onChange={(e) => onChange((e.target.value || undefined) as DataQuality | undefined)} className="rounded-md border border-gray-300 px-2 py-1 text-xs bg-white" aria-label="Data quality">
    <option value="">Data quality: automatic</option>
    <option value="primary">Primary (metered / invoiced)</option>
    <option value="secondary">Secondary (supplier averages)</option>
    <option value="estimate">Estimate</option>
  </select>
);

const Section: React.FC<{ title: string; children: React.ReactNode; right?: React.ReactNode }> = ({ title, children, right }) => (
  <section className="rounded-xl border border-gray-200 bg-white p-4">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
      {right}
    </div>
    {children}
  </section>
);

function Rows<T>({ rows, onChange, blank, render }: { rows: T[]; onChange: (r: T[]) => void; blank: T; render: (row: T, set: (patch: Partial<T>) => void) => React.ReactNode }) {
  return (
    <div className="space-y-2">
      {rows.map((row, i) => (
        <div key={i} className="flex flex-wrap items-end gap-2">
          {render(row, (patch) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r))))}
          <button type="button" onClick={() => onChange(rows.filter((_, j) => j !== i))} className="text-xs text-red-600 underline pb-2">Remove</button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...rows, { ...blank }])} className="text-xs text-emerald-700 underline">+ Add row</button>
    </div>
  );
}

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

  if (error && !event) return <div className="p-6"><p className="text-gray-700">{error}</p><Link to="/" className="underline">Back</Link></div>;
  if (!event || !inputs || !result) return <div className="min-h-screen" aria-busy="true" />;

  return (
    <div className="min-h-screen bg-[#f6f4ee]">
      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link to="/" className="text-xs text-gray-500 underline">← Back to app</Link>
            <h1 className="text-2xl font-semibold text-gray-900">{event.name}: detailed measurement</h1>
            <p className="text-sm text-gray-600">Methodology v2 · factor set {FACTOR_SET.version}{FACTOR_SET.reviewed ? '' : ' (pending source review)'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['estimate', 'plan', 'measure'] as Mode[]).map((m) => (
              <button key={m} onClick={() => set('mode', m)} className={`rounded-lg px-3 py-2 text-sm border ${inputs.mode === m ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white border-gray-300'}`}>
                {m === 'estimate' ? 'Estimate (bid)' : m === 'plan' ? 'Plan (forecast)' : 'Measure (actuals)'}
              </button>
            ))}
          </div>
        </div>
        {message && <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p>}
        {error && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}

        <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4 min-w-0">
            <Section title="Event">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className="block"><span className="text-xs text-gray-600">Country</span>
                  <select value={inputs.event.country} onChange={(e) => set('event', { ...inputs.event, country: e.target.value })} className="mt-0.5 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm bg-white">
                    {GRID_COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <Num label="Days" value={inputs.event.days} onChange={(v) => set('event', { ...inputs.event, days: v || 1 })} />
                <Num label="Attendees" value={inputs.event.attendees} onChange={(v) => set('event', { ...inputs.event, attendees: v || 1 })} />
                <label className="block"><span className="text-xs text-gray-600">Venue type</span>
                  <select value={inputs.event.venueType} onChange={(e) => set('event', { ...inputs.event, venueType: e.target.value as any })} className="mt-0.5 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm bg-white">
                    <option value="indoor">Indoor</option><option value="outdoor">Outdoor</option><option value="hybrid">Hybrid</option><option value="virtual">Virtual</option>
                  </select>
                </label>
              </div>
              <div className="mt-3 flex flex-wrap gap-4 text-sm text-gray-700">
                <label className="flex items-center gap-2"><input type="checkbox" checked={!!inputs.event.organiserControlsVenue} onChange={(e) => set('event', { ...inputs.event, organiserControlsVenue: e.target.checked })} /> We operate this venue (Scope 1/2)</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={inputs.event.includeRadiativeForcing !== false} onChange={(e) => set('event', { ...inputs.event, includeRadiativeForcing: e.target.checked })} /> Include high-altitude warming effect of flights</label>
              </div>
            </Section>

            <Section title="Venue energy" right={<Quality value={inputs.energy?.quality} onChange={(q) => set('energy', { ...inputs.energy, quality: q })} />}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Num label="Electricity" unit="kWh" value={inputs.energy?.electricityKwh} onChange={(v) => set('energy', { ...inputs.energy, electricityKwh: v })} />
                <Num label="…or floor area" unit="m²" value={inputs.energy?.floorAreaM2} onChange={(v) => set('energy', { ...inputs.energy, floorAreaM2: v })} />
                <Num label="Hours per day" value={inputs.energy?.hoursPerDay} onChange={(v) => set('energy', { ...inputs.energy, hoursPerDay: v })} />
                <Num label="Generator diesel" unit="L" value={inputs.energy?.dieselLitres} onChange={(v) => set('energy', { ...inputs.energy, dieselLitres: v })} />
                <Num label="LPG" unit="L" value={inputs.energy?.lpgLitres} onChange={(v) => set('energy', { ...inputs.energy, lpgLitres: v })} />
                <Num label="Natural gas" unit="kWh" value={inputs.energy?.gasKwh} onChange={(v) => set('energy', { ...inputs.energy, gasKwh: v })} />
                <Num label="Certified renewable share" unit="%" value={inputs.energy?.renewableSharePct} onChange={(v) => set('energy', { ...inputs.energy, renewableSharePct: v })} />
                <label className="flex items-center gap-2 text-xs text-gray-700 pt-5"><input type="checkbox" checked={!!inputs.energy?.renewableEvidence} onChange={(e) => set('energy', { ...inputs.energy, renewableEvidence: e.target.checked })} /> We hold certificates (REC/I-REC)</label>
              </div>
            </Section>

            <Section title="Travel" right={<Quality value={inputs.travel?.quality} onChange={(q) => set('travel', { ...inputs.travel!, quality: q })} />}>
              <Rows<Seg> rows={inputs.travel?.segments || []} onChange={(segments) => set('travel', { ...inputs.travel, segments })}
                blank={{ group: 'attendee', mode: 'car_unknown', oneWayKm: 20, people: 10 }}
                render={(r, s) => (<>
                  <select value={r.group} onChange={(e) => s({ group: e.target.value as any })} className="rounded-md border border-gray-300 px-2 py-1.5 text-sm bg-white"><option value="attendee">Attendees</option><option value="staff">Staff</option></select>
                  <select value={r.mode} onChange={(e) => s({ mode: e.target.value as TravelMode })} className="rounded-md border border-gray-300 px-2 py-1.5 text-sm bg-white">{TRAVEL_MODES.map((m) => <option key={m} value={m}>{label(m)}</option>)}</select>
                  <Num className="w-24" label="People" value={r.people} onChange={(v) => s({ people: v || 0 })} />
                  <Num className="w-28" label="One way" unit="km" value={r.oneWayKm} onChange={(v) => s({ oneWayKm: v || 0 })} />
                  <label className="flex items-center gap-1 text-xs pb-2"><input type="checkbox" checked={r.returnTrip !== false} onChange={(e) => s({ returnTrip: e.target.checked })} /> return</label>
                </>)} />
              {inputs.travel?.surveyResponseRate !== undefined && <p className="mt-2 text-xs text-gray-600">From survey, response rate {Math.round((inputs.travel.surveyResponseRate || 0) * 100)}%.</p>}
            </Section>

            <Section title="Accommodation" right={<Quality value={inputs.accommodation?.quality} onChange={(q) => set('accommodation', { ...inputs.accommodation!, quality: q })} />}>
              <Rows<Stay> rows={inputs.accommodation?.stays || []} onChange={(stays) => set('accommodation', { ...inputs.accommodation, stays })}
                blank={{ group: 'attendee', country: inputs.event.country, roomNights: 10 }}
                render={(r, s) => (<>
                  <select value={r.group} onChange={(e) => s({ group: e.target.value as any })} className="rounded-md border border-gray-300 px-2 py-1.5 text-sm bg-white"><option value="attendee">Attendees</option><option value="staff">Staff</option></select>
                  <input value={r.country} maxLength={2} onChange={(e) => s({ country: e.target.value.toUpperCase() })} className="w-16 rounded-md border border-gray-300 px-2 py-1.5 text-sm uppercase" aria-label="Hotel country" />
                  <Num className="w-32" label="Room-nights" value={r.roomNights} onChange={(v) => s({ roomNights: v || 0 })} />
                </>)} />
            </Section>

            <Section title="Food & drink" right={<Quality value={inputs.catering?.quality} onChange={(q) => set('catering', { ...inputs.catering, quality: q })} />}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {MEALS.map((m) => <Num key={m} label={`${MEAL_LABELS[m]} meals`} value={inputs.catering?.meals?.[m]} onChange={(v) => set('catering', { ...inputs.catering, meals: { ...inputs.catering?.meals, [m]: v } })} />)}
              </div>
            </Section>

            <Section title="Materials, stands & merchandise" right={<Quality value={inputs.materials?.quality} onChange={(q) => set('materials', { ...inputs.materials!, quality: q })} />}>
              <Rows<Item> rows={inputs.materials?.items || []} onChange={(items) => set('materials', { ...inputs.materials, items })}
                blank={{ material: 'paper', kg: 10, expectedUses: 1 }}
                render={(r, s) => (<>
                  <input value={r.label || ''} onChange={(e) => s({ label: e.target.value })} placeholder="What (e.g. stand panels)" className="w-44 rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
                  <select value={r.material} onChange={(e) => s({ material: e.target.value })} className="rounded-md border border-gray-300 px-2 py-1.5 text-sm bg-white">{MATERIALS.map((m) => <option key={m} value={m}>{label(m)}</option>)}</select>
                  <Num className="w-24" label="Weight" unit="kg" value={r.kg} onChange={(v) => s({ kg: v || 0 })} />
                  <Num className="w-28" label="Expected uses" value={r.expectedUses} onChange={(v) => s({ expectedUses: v })} />
                </>)} />
            </Section>

            <Section title="Freight & logistics" right={<Quality value={inputs.freight?.quality} onChange={(q) => set('freight', { ...inputs.freight!, quality: q })} />}>
              <Rows<Leg> rows={inputs.freight?.legs || []} onChange={(legs) => set('freight', { ...inputs.freight, legs })}
                blank={{ mode: 'hgv', tonnes: 1, km: 50 }}
                render={(r, s) => (<>
                  <select value={r.mode} onChange={(e) => s({ mode: e.target.value as any })} className="rounded-md border border-gray-300 px-2 py-1.5 text-sm bg-white">{Object.keys(FACTOR_SET.freight).map((m) => <option key={m} value={m}>{m}</option>)}</select>
                  <Num className="w-24" label="Tonnes" value={r.tonnes} onChange={(v) => s({ tonnes: v || 0 })} />
                  <Num className="w-24" label="Distance" unit="km" value={r.km} onChange={(v) => s({ km: v || 0 })} />
                </>)} />
            </Section>

            <Section title="Waste" right={<Quality value={inputs.waste?.quality} onChange={(q) => set('waste', { ...inputs.waste!, quality: q })} />}>
              <Rows<Stream> rows={inputs.waste?.streams || []} onChange={(streams) => set('waste', { ...inputs.waste, streams })}
                blank={{ treatment: 'recycling', kg: 10 }}
                render={(r, s) => (<>
                  <select value={r.treatment} onChange={(e) => s({ treatment: e.target.value })} className="rounded-md border border-gray-300 px-2 py-1.5 text-sm bg-white">{WASTE.map((w) => <option key={w} value={w}>{label(w)}</option>)}</select>
                  <Num className="w-28" label="Weight" unit="kg" value={r.kg} onChange={(v) => s({ kg: v || 0 })} />
                </>)} />
            </Section>

            <div className="grid gap-4 sm:grid-cols-2">
              <Section title="Water"><Num label="Water used" unit="m³" value={inputs.water?.m3} onChange={(v) => set('water', { ...inputs.water, m3: v })} /></Section>
              <Section title="Digital & streaming"><Num label="Viewer-hours" value={inputs.digital?.viewerHours} onChange={(v) => set('digital', { ...inputs.digital, viewerHours: v })} /></Section>
            </div>

            {inputs.mode !== 'measure' && (
              <Section title="Targets (Plan)">
                <p className="mb-2 text-xs text-gray-600">Optional maximum kg CO₂e per category or for the whole event. Targets appear in the bid pack and in plan-vs-actual.</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <Num label="Whole event" unit="kg" value={inputs.targets?.total} onChange={(v) => set('targets', { ...inputs.targets, total: v })} />
                  {CATEGORY_KEYS.map((k) => (
                    <Num key={k} label={CATEGORY_LABELS[k]} unit="kg" value={inputs.targets?.[k]} onChange={(v) => set('targets', { ...inputs.targets, [k]: v })} />
                  ))}
                </div>
              </Section>
            )}

            <Section title="Attendee travel survey">
              {!survey ? (
                <button onClick={async () => { const r = await measurementApi.createSurvey(eventId); if (r.error) setError(r.error); reload(); }} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm text-white">Create survey link</button>
              ) : (
                <div className="space-y-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <input readOnly value={surveyUrl} className="min-w-0 flex-1 rounded-md border border-gray-300 px-2 py-1.5 text-xs" aria-label="Survey link" />
                    <button onClick={() => navigator.clipboard.writeText(surveyUrl)} className="rounded-md border border-gray-300 px-2 py-1.5 text-xs">Copy</button>
                    <button onClick={async () => { await measurementApi.setSurveyOpen(eventId, !survey.survey.isOpen); reload(); }} className="rounded-md border border-gray-300 px-2 py-1.5 text-xs">{survey.survey.isOpen ? 'Close survey' : 'Reopen'}</button>
                    <a href={`/live/${survey.survey.token}`} target="_blank" rel="noopener noreferrer" className="rounded-md border border-gray-300 px-2 py-1.5 text-xs">Open venue live screen</a>
                  </div>
                  <p className="text-gray-700">
                    {survey.responses.attendees} attendee and {survey.responses.staff} staff responses
                    {survey.responseRate !== null && ` · ${Math.round(survey.responseRate * 100)}% of ${survey.expectedAttendees} attendees`}
                    {survey.scaleFactor > 1 && ` · scaled ×${survey.scaleFactor} to full attendance`}
                  </p>
                  <button disabled={!survey.responses.attendees && !survey.responses.staff} onClick={applySurvey} className="rounded-lg bg-emerald-700 px-3 py-2 text-white disabled:opacity-50">Use survey data</button>
                  <details>
                    <summary className="cursor-pointer text-xs text-gray-600">Import from a spreadsheet (CSV)</summary>
                    <p className="mt-2 text-xs text-gray-600">Columns: mode, one_way_km, return_trip, car_occupancy, hotel_nights, hotel_country, group. Modes as in the survey (e.g. car_petrol, flight_domestic).</p>
                    <textarea value={csv} onChange={(e) => setCsv(e.target.value)} rows={4} placeholder={'mode,one_way_km,hotel_nights\ncar_petrol,25,0\nflight_domestic,1300,2'} className="mt-2 w-full rounded-md border border-gray-300 px-2 py-1.5 font-mono text-xs" />
                    <button onClick={async () => { const r = await measurementApi.importSurvey(eventId, csv); if (r.error) setError(r.error); else { setMessage(`Imported ${r.data!.imported} rows.`); setCsv(''); reload(); } }} className="mt-2 rounded-md border border-gray-300 px-2 py-1.5 text-xs">Import</button>
                  </details>
                  <details>
                    <summary className="cursor-pointer text-xs text-gray-600">Import from Eventbrite</summary>
                    <p className="mt-2 text-xs text-gray-600">Add these questions to your Eventbrite registration form, then paste your Eventbrite private token (Account settings → Developer links → API keys). The token is used for this import only and is not stored. Only the answers are read, never names or emails.</p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <input value={eb.token} onChange={(e) => setEb({ ...eb, token: e.target.value.trim() })} placeholder="Private token" type="password" autoComplete="off" className="rounded-md border border-gray-300 px-2 py-1.5 text-xs" />
                      <input value={eb.eventbriteEventId} onChange={(e) => setEb({ ...eb, eventbriteEventId: e.target.value.replace(/\D/g, '') })} placeholder="Eventbrite event ID (number in the URL)" className="rounded-md border border-gray-300 px-2 py-1.5 text-xs" />
                      <input value={eb.modeQuestion} onChange={(e) => setEb({ ...eb, modeQuestion: e.target.value })} aria-label="Travel mode question" className="rounded-md border border-gray-300 px-2 py-1.5 text-xs" />
                      <input value={eb.distanceQuestion} onChange={(e) => setEb({ ...eb, distanceQuestion: e.target.value })} aria-label="Distance question" className="rounded-md border border-gray-300 px-2 py-1.5 text-xs" />
                      <input value={eb.nightsQuestion} onChange={(e) => setEb({ ...eb, nightsQuestion: e.target.value })} aria-label="Hotel nights question" className="rounded-md border border-gray-300 px-2 py-1.5 text-xs" />
                    </div>
                    <button onClick={async () => { const r = await measurementApi.importEventbrite(eventId, eb); if (r.error) setError(r.error); else { setMessage(`Eventbrite: ${r.data!.imported} of ${r.data!.attendees} attendees imported${r.data!.skipped ? `, ${r.data!.skipped} skipped (answer unclear)` : ''}.`); setEb({ ...eb, token: '' }); reload(); } }} disabled={!eb.token || !eb.eventbriteEventId} className="mt-2 rounded-md border border-gray-300 px-2 py-1.5 text-xs disabled:opacity-50">Import from Eventbrite</button>
                  </details>
                </div>
              )}
            </Section>

            <Section title="Climate contribution (carbon credits)">
              <CreditContributions eventId={eventId} measuredKg={history.find((h) => h.mode === 'measure') ? Number(history.find((h) => h.mode === 'measure').total_kg) : null} />
            </Section>

            <Section title="Supplier data requests">
              <div className="flex flex-wrap items-end gap-2">
                <label className="block"><span className="text-xs text-gray-600">Supplier</span><input value={newSupplier.supplierName} onChange={(e) => setNewSupplier({ ...newSupplier, supplierName: e.target.value })} className="mt-0.5 rounded-md border border-gray-300 px-2 py-1.5 text-sm" /></label>
                <select value={newSupplier.supplierType} onChange={(e) => setNewSupplier({ ...newSupplier, supplierType: e.target.value })} className="rounded-md border border-gray-300 px-2 py-1.5 text-sm bg-white">
                  {['venue', 'caterer', 'production', 'logistics', 'waste', 'other'].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <button disabled={!newSupplier.supplierName.trim()} onClick={async () => { const r = await measurementApi.createSupplierRequest(eventId, newSupplier); if (r.error) setError(r.error); else { setNewSupplier({ supplierName: '', supplierType: 'venue', message: '' }); reload(); } }} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm text-white disabled:opacity-50">Create request link</button>
              </div>
              {suppliers.length > 0 && (
                <ul className="mt-3 divide-y divide-gray-100 text-sm">
                  {suppliers.map((s) => {
                    const url = `${window.location.origin}/supplier-data/${s.token}`;
                    return (
                      <li key={s.id} className="flex flex-wrap items-center gap-2 py-2">
                        <span className="font-medium">{s.supplier_name}</span>
                        <span className="text-xs text-gray-500">{s.supplier_type} · {s.status}</span>
                        <span className="flex-1" />
                        {s.status === 'pending' && <button onClick={() => navigator.clipboard.writeText(url)} className="rounded-md border border-gray-300 px-2 py-1 text-xs">Copy link</button>}
                        {s.status === 'submitted' && <button onClick={() => applySupplier(s.response)} className="rounded-md bg-emerald-700 px-2 py-1 text-xs text-white">Use data</button>}
                        {s.status !== 'cancelled' && <button onClick={async () => { await measurementApi.cancelSupplierRequest(s.id); reload(); }} className="text-xs text-red-600 underline">Cancel</button>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Section>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
            <Section title="Result (live)">
              <label className="mb-2 flex items-center gap-2 text-xs text-gray-600"><input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} /> Live mode (refresh survey and supplier data every 30 s)</label>
              <p className="text-3xl font-semibold text-gray-900">{fmt(result.totalKg)} <span className="text-base font-normal text-gray-500">CO₂e</span></p>
              <p className="text-sm text-gray-600">{result.perAttendeeKg} kg per attendee · range {fmt(result.dataQuality.lowKg)}–{fmt(result.dataQuality.highKg)}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-lg bg-gray-50 p-2"><div className="text-lg font-semibold">{result.dataQuality.score}</div>data quality</div>
                <div className="rounded-lg bg-gray-50 p-2"><div className="text-lg font-semibold">{result.coverage.measured}/{result.coverage.total}</div>categories</div>
                <div className="rounded-lg bg-gray-50 p-2"><div className="text-lg font-semibold">{result.greenScore}</div>green score</div>
              </div>
              <table className="mt-3 w-full text-xs">
                <tbody>
                  {CATEGORY_KEYS.map((k) => (
                    <tr key={k} className="border-t border-gray-100">
                      <td className="py-1">{CATEGORY_LABELS[k]}</td>
                      <td className="py-1 text-right">{result.categories[k].measured ? fmt(result.categories[k].kg) : <span className="text-gray-400">not measured</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs text-gray-600">Scope 1 {fmt(result.scopes.scope1)} · Scope 2 {fmt(result.scopes.scope2LocationBased)} · Scope 3 {fmt(result.scopes.scope3)}</p>
              {result.warnings.map((w) => <p key={w} className="mt-2 text-xs text-amber-700">{w}</p>)}
              <button onClick={save} disabled={saving} className="mt-4 w-full rounded-lg bg-emerald-700 py-2.5 text-sm font-medium text-white disabled:opacity-50">{saving ? 'Saving…' : `Save ${label(inputs.mode)} calculation`}</button>
              <button onClick={async () => { const err = await downloadAuthenticated(`/exports/events/${eventId}/report.xlsx`, 'ecobserve-report.xlsx'); if (err) setError(/tier/i.test(err) ? 'The reporting pack is available on Impact Leader and above.' : err); }} className="mt-2 w-full rounded-lg border border-gray-300 bg-white py-2.5 text-sm">Download reporting pack (Excel)</button>
              <button onClick={async () => { const err = await downloadAuthenticated(`/exports/events/${eventId}/report.pdf`, 'ecobserve-report.pdf'); if (err) setError(/tier/i.test(err) ? 'The PDF report is available on Impact Leader and above.' : err); }} className="mt-2 w-full rounded-lg border border-gray-300 bg-white py-2.5 text-sm">Download client report (PDF)</button>
              <button onClick={async () => { const err = await downloadAuthenticated(`/measurement/events/${eventId}/bid-pack.pdf`, 'ecobserve-bid-pack.pdf'); if (err) setError(err); }} className="mt-2 w-full rounded-lg border border-gray-300 bg-white py-2.5 text-sm">Download bid pack (PDF)</button>
              <p className="mt-2 text-[11px] text-gray-500">Reports list every factor and its source. Planning-grade, not third-party verified.</p>
              {clients && (
                <label className="mt-3 block text-xs text-gray-600">Client
                  <select defaultValue={event.client_id || ''} onChange={async (e) => { const r = await clientsApi.assignEvent(eventId, e.target.value || null); if (r.error) setError(r.error); else setMessage('Client updated.'); }} className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm bg-white">
                    <option value="">No client</option>
                    {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
              )}
            </Section>

            {compare && (
              <Section title="Plan vs actual">
                <p className="mb-2 text-sm">Plan {fmt(compare.plan.totalKg)} → actual {fmt(compare.actual.totalKg)} ({compare.differenceKg >= 0 ? '+' : ''}{fmt(compare.differenceKg)})</p>
                <table className="w-full text-xs">
                  <tbody>
                    {compare.categories.filter((c: any) => c.planKg !== null || c.actualKg !== null).map((c: any) => (
                      <tr key={c.category} className="border-t border-gray-100">
                        <td className="py-1">{c.label}</td>
                        <td className="py-1 text-right">{c.planKg !== null ? fmt(c.planKg) : '–'}</td>
                        <td className="py-1 text-right">{c.actualKg !== null ? fmt(c.actualKg) : '–'}</td>
                        <td className={`py-1 text-right ${c.differencePct > 0 ? 'text-red-700' : 'text-emerald-700'}`}>{c.differencePct !== null ? `${c.differencePct > 0 ? '+' : ''}${c.differencePct}%` : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Section>
            )}

            {history.length > 0 && (
              <Section title="Saved calculations">
                <ul className="space-y-1 text-xs">
                  {history.slice(0, 10).map((h) => (
                    <li key={h.id} className="flex justify-between gap-2">
                      <button className="underline" onClick={async () => { const f = await measurementApi.get(h.id); if (f.data) setInputs(f.data.footprint.inputs); }}>{label(h.mode)} · {new Date(h.created_at).toLocaleDateString()}</button>
                      <span>{fmt(Number(h.total_kg))}</span>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};

export default EventMeasurement;
