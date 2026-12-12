import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Award, CheckCircle2, Download, ExternalLink, Save } from 'lucide-react';
import { calculateFootprintV2, CATEGORY_LABELS, type V2Inputs, type V2Result } from '@shared/footprint-v2';
import { computeLevers, compareFormats, RAIL_SWITCH_MAX_KM } from '@shared/scenarios';
import { FACTOR_SET, GRID_COUNTRIES } from '@shared/factors';
import { certificatesApi, eventsApi, measurementApi } from '@/services/api';
import { Badge, Button, ButtonLink, Card, EmptyState, Field, Notice, PageHeader } from '@/components/app/ui';
import { FootprintInputsForm, ResultSummary, fmt, label } from '@/components/footprint/FootprintForm';
import type { WorkspacePatch, WorkspaceState } from '@/lib/journey';

/**
 * Workspace panels. Every figure comes from the sourced engine (methodology v2) run on the
 * user's own inputs; nothing here is a default percentage or an illustrative number.
 */

type Update = (patch: WorkspacePatch) => void;
type Nav = (section: string) => void;

const NoInputs: React.FC<{ onNavigate: Nav }> = ({ onNavigate }) => (
  <Card>
    <EmptyState title="No calculation yet" action={<Button variant="primary" onClick={() => onNavigate('calculator')}>Open the calculator</Button>}>
      Enter your event in the calculator first. This page works from those figures.
    </EmptyState>
  </Card>
);

// ------------------------------------------------------------------------- calculator

export const CalculatorPanel: React.FC<{ inputs: V2Inputs; setInputs: (i: V2Inputs) => void; onNavigate: Nav; savedEventName?: string; onDone: () => void }> = ({ inputs, setInputs, onNavigate, savedEventName, onDone }) => {
  const result = useMemo(() => calculateFootprintV2(inputs), [inputs]);
  const set = <K extends keyof V2Inputs>(key: K, value: V2Inputs[K]) => setInputs({ ...inputs, [key]: value });
  return (
    <div className="app-portal">
      <PageHeader
        title="Footprint calculator"
        description={`Estimate · methodology v2 · emission factors set ${FACTOR_SET.version} (UK DESNZ 2025, Our World in Data, Scarborough et al. 2023). Your inputs are saved to your workspace as you type.`}
        actions={savedEventName ? <Badge tone="olive">Event: {savedEventName}</Badge> : undefined}
      />
      <div className="app-split">
        <div style={{ minWidth: 0 }} className="app-stack">
          <FootprintInputsForm inputs={inputs} set={set} />
        </div>
        <aside aria-label="Result">
          <Card title="Result" description="Updates as you type">
            <ResultSummary result={result} />
            <Button variant="primary" style={{ width: '100%', marginTop: 16, height: 40 }} onClick={onDone}>See results and reduction options<ArrowRight aria-hidden="true" /></Button>
            <Button style={{ width: '100%', marginTop: 8 }} onClick={() => onNavigate('save')}><Save aria-hidden="true" />Save to an event</Button>
          </Card>
        </aside>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------------- results

export const ResultsPanel: React.FC<{ inputs?: V2Inputs; onNavigate: Nav }> = ({ inputs, onNavigate }) => {
  const result = useMemo(() => (inputs ? calculateFootprintV2(inputs) : null), [inputs]);
  if (!inputs || !result) return <NoInputs onNavigate={onNavigate} />;
  return (
    <div className="app-portal">
      <PageHeader title="Results" description="Your footprint by category and scope, with the source of every emission factor used." />
      <div className="app-split">
        <div style={{ minWidth: 0 }} className="app-stack">
          <ScopesCard result={result} />
          <SourcesCard result={result} />
        </div>
        <aside aria-label="Summary"><Card title="Summary"><ResultSummary result={result} /></Card></aside>
      </div>
    </div>
  );
};

const ScopesCard: React.FC<{ result: V2Result }> = ({ result }) => (
  <Card title="By scope (GHG Protocol)" description="Scope 2 is shown location-based and market-based. Attendee travel is reported separately from Scope 3 categories." flush>
    <table className="app-table">
      <tbody>
        <tr><td>Scope 1 (fuel you burn)</td><td className="r num">{fmt(result.scopes.scope1)}</td></tr>
        <tr><td>Scope 2, location-based</td><td className="r num">{fmt(result.scopes.scope2LocationBased)}</td></tr>
        <tr><td>Scope 2, market-based</td><td className="r num">{fmt(result.scopes.scope2MarketBased)}</td></tr>
        {Object.entries(result.scopes.scope3ByCategory).map(([k, v]) => <tr key={k}><td>Scope 3: {k}</td><td className="r num">{fmt(v)}</td></tr>)}
      </tbody>
    </table>
  </Card>
);

const SourcesCard: React.FC<{ result: V2Result }> = ({ result }) => (
  <Card title="Emission factors used" description={`Factor set ${result.factorSetVersion}${result.factorSetReviewed ? ', source-reviewed' : ''}. Values marked "EcobServe assumption" are not from a published source.`} flush>
    <table className="app-table">
      <thead><tr><th>Factor</th><th className="r">kg CO₂e</th><th>Per</th><th className="hide-sm">Source</th></tr></thead>
      <tbody>
        {result.factorsUsed.map((f) => (
          <tr key={f.key}>
            <td>{label(f.key.replace('.', ': '))}</td>
            <td className="r num">{f.value}</td>
            <td>{f.unit}</td>
            <td className="hide-sm app-small">{f.source}{f.year ? `, ${f.year}` : ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </Card>
);

// ------------------------------------------------------------------------- levers + formats

export const LeversPanel: React.FC<{ inputs?: V2Inputs; format?: WorkspaceState['format']; update: Update; onNavigate: Nav }> = ({ inputs, format, update, onNavigate }) => {
  const levers = useMemo(() => (inputs ? computeLevers(inputs) : []), [inputs]);
  const share = format?.remoteSharePct ?? 50;
  const hours = format?.hoursPerDay ?? inputs?.energy?.hoursPerDay ?? 8;
  const formats = useMemo(() => (inputs && inputs.event.venueType !== 'virtual' ? compareFormats(inputs, share, hours) : null), [inputs, share, hours]);
  if (!inputs) return <NoInputs onNavigate={onNavigate} />;
  const location = levers.filter((l) => l.basis === 'location');
  const market = levers.filter((l) => l.basis === 'market');
  return (
    <div className="app-portal">
      <PageHeader title="Reduction options" description="Each saving is calculated by running your own figures again with one change. Nothing is an assumed percentage; options appear only for data you have entered." />
      <div className="app-stack">
        <Card title="Changes that reduce your footprint" flush>
          {location.length === 0 ? (
            <div style={{ padding: 20 }} className="app-muted">No options yet. They appear when you enter meals with meat, short flights (up to {RAIL_SWITCH_MAX_KM} km), car travel, printed paper or landfill waste.</div>
          ) : (
            <table className="app-table">
              <thead><tr><th>Change</th><th className="hide-sm">What changes</th><th className="r">Saving</th><th className="r">Share</th></tr></thead>
              <tbody>
                {location.map((l) => (
                  <tr key={l.id}>
                    <td><div style={{ fontWeight: 600 }}>{l.title}</div><div className="app-muted app-small">{CATEGORY_LABELS[l.category]}{l.caveat ? ` · ${l.caveat}` : ''}</div></td>
                    <td className="hide-sm app-small">{l.change}</td>
                    <td className="r num">{fmt(l.savingKg)}</td>
                    <td className="r num">{l.savingPct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        {market.length > 0 && (
          <Card title="Reporting option: renewable electricity certificates">
            {market.map((l) => (
              <p key={l.id}><strong>{l.change}</strong> would report {fmt(l.savingKg)} less market-based Scope 2. {l.caveat}</p>
            ))}
          </Card>
        )}

        {formats && (
          <Card title="Format comparison" description="Remote attendees do not travel, stay or eat at the venue; they stream instead (viewer-hours × the Carbon Trust streaming factor).">
            <div className="app-form-grid" style={{ marginBottom: 16 }}>
              <Field label={`Hybrid: remote share (${share}%)`}>
                <input type="range" min={5} max={95} step={5} value={share} onChange={(e) => update({ format: { ...format, remoteSharePct: Number(e.target.value) } })} aria-label="Remote attendee share" />
              </Field>
              <Field label="Streaming hours per day">
                <input inputMode="decimal" className="app-input num" value={hours} onChange={(e) => { const v = Number(e.target.value.replace(/[^\d.]/g, '')); if (v <= 24) update({ format: { ...format, hoursPerDay: v } }); }} />
              </Field>
            </div>
            <table className="app-table">
              <thead><tr><th>Format</th><th className="r">Total</th><th className="r">Per attendee</th></tr></thead>
              <tbody>
                {formats.map((f) => (
                  <tr key={f.format}>
                    <td style={{ textTransform: 'capitalize' }}>{f.format}{f.format === 'hybrid' ? ` (${f.remoteSharePct}% remote)` : ''}</td>
                    <td className="r num">{fmt(f.totalKg)}</td>
                    <td className="r num">{f.perAttendeeKg} kg</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------------- costs

export const CostsPanel: React.FC<{ inputs?: V2Inputs; costs?: WorkspaceState['costs']; update: Update; defaultCurrency: string; onNavigate: Nav }> = ({ inputs, costs, update, defaultCurrency, onNavigate }) => {
  const result = useMemo(() => (inputs ? calculateFootprintV2(inputs) : null), [inputs]);
  const levers = useMemo(() => (inputs ? computeLevers(inputs).filter((l) => l.basis === 'location') : []), [inputs]);
  if (!inputs || !result) return <NoInputs onNavigate={onNavigate} />;
  const currency = costs?.currency || defaultCurrency;
  const price = costs?.carbonPricePerTonne;
  const tariff = costs?.electricityTariffPerKwh;
  const money = (v: number) => v.toLocaleString(undefined, { style: 'currency', currency, maximumFractionDigits: 0 });
  const setCost = (patch: Partial<NonNullable<WorkspaceState['costs']>>) => update({ costs: { ...costs, currency, ...patch } });
  const num = (v: string) => { const x = v.replace(/[^\d.]/g, ''); return x === '' ? undefined : Number(x); };
  return (
    <div className="app-portal">
      <PageHeader title="Costs" description="Worked out only from the prices you enter here and your own footprint. EcobServe does not assume any saving percentages." />
      <div className="app-stack">
        <Card title="Your prices">
          <div className="app-form-grid">
            <Field label="Currency" hint="3-letter code"><input className="app-input" maxLength={3} value={currency} onChange={(e) => setCost({ currency: e.target.value.toUpperCase().replace(/[^A-Z]/g, '') || defaultCurrency })} /></Field>
            <Field label="Carbon price (per tonne CO₂e)" hint="Your internal carbon price, or a tax rate that applies to you, e.g. South Africa's carbon tax."><input inputMode="decimal" className="app-input num" value={price ?? ''} onChange={(e) => setCost({ carbonPricePerTonne: num(e.target.value) })} /></Field>
            <Field label="Electricity tariff (per kWh)" hint="From your venue or utility bill."><input inputMode="decimal" className="app-input num" value={tariff ?? ''} onChange={(e) => setCost({ electricityTariffPerKwh: num(e.target.value) })} /></Field>
          </div>
        </Card>

        <Card title="What it is worth">
          {price === undefined && tariff === undefined ? (
            <p className="app-muted">Enter a carbon price or an electricity tariff to see values.</p>
          ) : (
            <table className="app-kv">
              <tbody>
                {price !== undefined && <tr><td>Carbon cost of this event at your price</td><td className="num">{money((result.totalKg / 1000) * price)}</td></tr>}
                {tariff !== undefined && result.energy.electricityKwh > 0 && <tr><td>Venue electricity ({Math.round(result.energy.electricityKwh).toLocaleString()} kWh)</td><td className="num">{money(result.energy.electricityKwh * tariff)}</td></tr>}
              </tbody>
            </table>
          )}
        </Card>

        {price !== undefined && levers.length > 0 && (
          <Card title="Carbon value of each reduction option" description="Tonnes saved × your carbon price. Changes in the cost of buying the alternatives (menus, tickets, contractors) are not included." flush>
            <table className="app-table">
              <thead><tr><th>Change</th><th className="r">Saving</th><th className="r">Carbon value</th></tr></thead>
              <tbody>{levers.map((l) => <tr key={l.id}><td>{l.title}</td><td className="r num">{fmt(l.savingKg)}</td><td className="r num">{money((l.savingKg / 1000) * price)}</td></tr>)}</tbody>
            </table>
          </Card>
        )}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------------- save

export const SavePanel: React.FC<{ inputs?: V2Inputs; savedEventId?: string; onSaved: (event: { id: string; name: string }) => void; onNavigate: Nav }> = ({ inputs, savedEventId, onSaved, onNavigate }) => {
  const [events, setEvents] = useState<{ id: string; name: string }[] | null>(null);
  const [target, setTarget] = useState<string>(savedEventId || 'new');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { eventsApi.getAll().then((r) => setEvents(r.data?.events || [])); }, []);
  useEffect(() => { if (savedEventId) setTarget(savedEventId); }, [savedEventId]);
  if (!inputs) return <NoInputs onNavigate={onNavigate} />;

  const save = async () => {
    setBusy(true); setError(null); setMessage(null);
    let event = events?.find((e) => e.id === target);
    if (target === 'new') {
      if (!name.trim()) { setError('Give the event a name.'); setBusy(false); return; }
      const r = await eventsApi.create({ name: name.trim(), attendeeCount: Math.round(inputs.event.attendees), countryCode: inputs.event.country });
      if (r.error || !r.data?.event) { setError(r.error || 'Could not create the event.'); setBusy(false); return; }
      event = { id: r.data.event.id, name: r.data.event.name };
    }
    if (!event) { setError('Choose an event.'); setBusy(false); return; }
    const saved = await measurementApi.save(event.id, inputs);
    setBusy(false);
    if (saved.error) { setError(saved.error); return; }
    setMessage(`Saved to "${event.name}".`);
    onSaved(event);
  };

  return (
    <div className="app-portal">
      <PageHeader title="Save to an event" description="Saves this calculation to the event in your organisation's workspace, with the factor set and engine version it used." />
      <Card>
        <div className="app-form-grid">
          <Field label="Event">
            <select className="app-select" value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="new">New event…</option>
              {(events || []).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </Field>
          {target === 'new' && <Field label="New event name"><input className="app-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={255} /></Field>}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
          <Button variant="primary" onClick={save} disabled={busy}><Save aria-hidden="true" />{busy ? 'Saving…' : `Save ${label(inputs.mode)}`}</Button>
          {savedEventId && <ButtonLink to={`/events/${savedEventId}/measure`}>Open detailed measurement<ExternalLink aria-hidden="true" /></ButtonLink>}
        </div>
        {message && <div style={{ marginTop: 12 }}><Notice icon={CheckCircle2}>{message}</Notice></div>}
        {error && <div style={{ marginTop: 12 }}><Notice tone="amber" icon={AlertTriangle}>{error}</Notice></div>}
      </Card>
    </div>
  );
};

// ------------------------------------------------------------------------- certificate

export const CertificatePanel: React.FC<{ savedEventId?: string; savedEventName?: string; onIssued: () => void; onNavigate: Nav }> = ({ savedEventId, savedEventName, onIssued, onNavigate }) => {
  const [hasMeasure, setHasMeasure] = useState<boolean | null>(null);
  const [issued, setIssued] = useState<{ number: string; verifyUrl: string; score: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!savedEventId) return;
    measurementApi.list(savedEventId).then((r) => setHasMeasure(!!r.data?.footprints?.some((f) => f.mode === 'measure')));
  }, [savedEventId]);

  if (!savedEventId) {
    return (
      <Card><EmptyState icon={Award} title="Save the event first" action={<Button variant="primary" onClick={() => onNavigate('save')}>Save to an event</Button>}>Certificates are issued for saved events.</EmptyState></Card>
    );
  }
  const issue = async () => {
    setBusy(true); setError(null);
    const r = await certificatesApi.issue(savedEventId);
    setBusy(false);
    if (r.error || !r.data) { setError(r.error || 'Could not issue the certificate.'); return; }
    const c = r.data.data.certificate;
    setIssued({ number: c.certificateNumber, verifyUrl: c.verifyUrl, score: c.score });
    onIssued();
  };
  const download = async () => {
    const blob = await certificatesApi.downloadPdf(savedEventId);
    if (!blob) { setError('Could not download the certificate.'); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `ecobserve-certificate-${issued?.number || 'event'}.pdf`; a.click(); URL.revokeObjectURL(a.href);
  };

  return (
    <div className="app-portal">
      <PageHeader title="Footprint certificate" description={`For "${savedEventName || 'your event'}". Certificates certify the measured footprint after the event, recalculated on the server, with a number anyone can verify online.`} />
      <Card>
        {hasMeasure === null ? <div className="app-muted" aria-busy="true">Checking the event…</div> : !hasMeasure ? (
          <>
            <Notice tone="amber" icon={AlertTriangle}>This event has no Measure (actuals) calculation yet. Estimates and plans cannot be certified.</Notice>
            <div style={{ marginTop: 12 }}><ButtonLink variant="primary" to={`/events/${savedEventId}/measure`}>Record actuals<ExternalLink aria-hidden="true" /></ButtonLink></div>
          </>
        ) : issued ? (
          <>
            <Notice icon={CheckCircle2}>Certificate {issued.number} issued. Data quality {issued.score}/100.</Notice>
            <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              <Button variant="primary" onClick={download}><Download aria-hidden="true" />Download PDF</Button>
              <a className="app-btn app-btn--secondary" href={issued.verifyUrl} target="_blank" rel="noopener noreferrer">Verification page<ExternalLink aria-hidden="true" /></a>
            </div>
          </>
        ) : (
          <Button variant="primary" onClick={issue} disabled={busy}><Award aria-hidden="true" />{busy ? 'Issuing…' : 'Issue certificate'}</Button>
        )}
        {error && <div style={{ marginTop: 12 }}><Notice tone="amber" icon={AlertTriangle}>{error}</Notice></div>}
      </Card>
    </div>
  );
};

// ------------------------------------------------------------------------- plan

export const PlanPanel: React.FC<{ onCreated: (event: { id: string; name: string }) => void }> = ({ onCreated }) => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', eventType: 'conference', startDate: '', attendeeCount: '', countryCode: 'ZA', location: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const r = await eventsApi.create({
      name: form.name.trim(), eventType: form.eventType, startDate: form.startDate || undefined, location: form.location.trim() || undefined,
      attendeeCount: form.attendeeCount ? Number(form.attendeeCount) : undefined, countryCode: form.countryCode,
    });
    setBusy(false);
    if (r.error || !r.data?.event) { setError(r.error || 'Could not create the event.'); return; }
    onCreated({ id: r.data.event.id, name: r.data.event.name });
    navigate(`/events/${r.data.event.id}/measure`);
  };
  return (
    <div className="app-portal">
      <PageHeader title="Plan an event" description="Create the event, then build its estimate (for the bid) and plan (forecast with targets) in the detailed calculator. Each version is saved with the event." />
      <Card>
        <form onSubmit={submit}>
          <div className="app-form-grid">
            <Field label="Event name"><input required maxLength={255} className="app-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Type">
              <select className="app-select" value={form.eventType} onChange={(e) => setForm({ ...form, eventType: e.target.value })}>
                {['conference', 'exhibition', 'corporate meeting', 'festival', 'concert', 'sports', 'gala', 'workshop', 'other'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Start date"><input type="date" className="app-input" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field>
            <Field label="Expected attendees"><input inputMode="numeric" className="app-input num" value={form.attendeeCount} onChange={(e) => setForm({ ...form, attendeeCount: e.target.value.replace(/\D/g, '') })} /></Field>
            <Field label="Country">
              <select className="app-select" value={form.countryCode} onChange={(e) => setForm({ ...form, countryCode: e.target.value })}>{GRID_COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            </Field>
            <Field label="Venue / city"><input maxLength={500} className="app-input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></Field>
          </div>
          <div style={{ marginTop: 16 }}><Button type="submit" variant="primary" disabled={busy || !form.name.trim()}>{busy ? 'Creating…' : 'Create and open the planner'}<ArrowRight aria-hidden="true" /></Button></div>
          {error && <div style={{ marginTop: 12 }}><Notice tone="amber" icon={AlertTriangle}>{error}</Notice></div>}
        </form>
      </Card>
      <p className="app-muted app-small" style={{ marginTop: 12 }}>Already have the event? Find it under <Link className="app-link" to="/#myevents">Events</Link>.</p>
    </div>
  );
};
