import React from 'react';
import { Button, Card, Field } from '@/components/app/ui';
import { CATEGORY_KEYS, CATEGORY_LABELS, type V2Inputs, type V2Result, type DataQuality, type TravelMode, type Mode } from '@shared/footprint-v2';
import { FACTOR_SET, GRID_COUNTRIES } from '@shared/factors';
import { Plus, Trash2 } from 'lucide-react';

/**
 * Inputs form and result card for the sourced footprint engine (methodology v2).
 * Shared by the workspace calculator and the per-event measurement page.
 */

export type Seg = NonNullable<V2Inputs['travel']>['segments'][number];
export type Stay = NonNullable<V2Inputs['accommodation']>['stays'][number];
export type Item = NonNullable<V2Inputs['materials']>['items'][number];
export type Leg = NonNullable<V2Inputs['freight']>['legs'][number];
export type Stream = NonNullable<V2Inputs['waste']>['streams'][number];

export const TRAVEL_MODES = Object.keys(FACTOR_SET.travel).concat('car_electric') as TravelMode[];
const MATERIALS = Object.keys(FACTOR_SET.material);
const WASTE = Object.keys(FACTOR_SET.waste);
export const MEALS = ['beef', 'other_meat', 'fish', 'vegetarian', 'vegan'] as const;
export const MEAL_LABELS: Record<string, string> = { beef: 'Meat-heavy', other_meat: 'Mixed with meat', fish: 'Fish', vegetarian: 'Vegetarian', vegan: 'Vegan' };
export const label = (s: string) => s.replace(/_/g, ' ');
export const fmt = (kg: number) => (kg >= 1000 ? `${(kg / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })} t` : `${Math.round(kg).toLocaleString()} kg`);

export const emptyInputs = (mode: Mode, attendees: number, country: string): V2Inputs => ({
  mode,
  event: { country, days: 1, attendees, venueType: 'indoor', organiserControlsVenue: false, includeRadiativeForcing: true },
  energy: {}, travel: { segments: [] }, accommodation: { stays: [] }, catering: { meals: {}, drinks: {} },
  materials: { items: [] }, freight: { legs: [] }, waste: { streams: [] }, water: {}, digital: {},
});

export const Num: React.FC<{ value: number | undefined; onChange: (v: number | undefined) => void; label: string; unit?: string; className?: string; width?: number }> = ({ value, onChange, label: l, unit, className, width }) => (
  <Field label={`${l}${unit ? ` (${unit})` : ''}`} className={className}>
    <input inputMode="decimal" value={value ?? ''} style={width ? { width } : undefined} className="app-input num"
      onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ''); onChange(v === '' ? undefined : Number(v)); }} />
  </Field>
);

export const Quality: React.FC<{ value?: DataQuality; onChange: (q: DataQuality | undefined) => void }> = ({ value, onChange }) => (
  <select value={value || ''} onChange={(e) => onChange((e.target.value || undefined) as DataQuality | undefined)} className="app-select" aria-label="Data quality">
    <option value="">Quality: automatic</option>
    <option value="primary">Primary (metered / invoiced)</option>
    <option value="secondary">Secondary (supplier averages)</option>
    <option value="estimate">Estimate</option>
  </select>
);

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }> = ({ label: l, children, ...rest }) => {
  const el = <select className="app-select" {...rest}>{children}</select>;
  return l ? <Field label={l}>{el}</Field> : el;
};

export function Rows<T>({ rows, onChange, blank, render, addLabel = 'Add row', empty }: { rows: T[]; onChange: (r: T[]) => void; blank: T; render: (row: T, set: (patch: Partial<T>) => void) => React.ReactNode; addLabel?: string; empty?: string }) {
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

export const CATEGORY_COLORS = ['#24402d', '#5a7a52', '#7d8247', '#a6875a', '#b4b57b', '#9db493', '#4b5026', '#6b5536', '#bccdb3'];


/** Every input card: event, energy, travel, accommodation, food, materials, freight, waste, water, digital. */
export const FootprintInputsForm: React.FC<{ inputs: V2Inputs; set: <K extends keyof V2Inputs>(key: K, value: V2Inputs[K]) => void }> = ({ inputs, set }) => (
  <>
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
  </>
);

/** Total, range, category split, scopes and warnings. */
export const ResultSummary: React.FC<{ result: V2Result }> = ({ result }) => {
  const catTotal = CATEGORY_KEYS.reduce((sum, k) => sum + (result.categories[k].measured ? result.categories[k].kg : 0), 0);
  return (
    <>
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
    </>
  );
};
