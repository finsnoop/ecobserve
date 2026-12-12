import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { eventsApi, measurementApi, clientsApi, downloadAuthenticated } from '@/services/api';
import {
  calculateFootprintV2, V2Inputs, Mode, DataQuality, CATEGORY_KEYS, CATEGORY_LABELS, TravelMode,
} from '@shared/footprint-v2';
import { FACTOR_SET, GRID_COUNTRIES } from '@shared/factors';
import CreditContributions from '@/components/ecobserve/CreditContributions';
import { FootprintInputsForm, ResultSummary, Num, Select, emptyInputs, fmt, label, type Stream } from '@/components/footprint/FootprintForm';
import AppShell from '@/components/app/AppShell';
import { Badge, Button, Card, Field, Notice, PageHeader, Tabs } from '@/components/app/ui';
import { AlertTriangle, CheckCircle2, Copy, Download, ExternalLink, FileSpreadsheet, FileText, Plus, Radio, Save, Trash2 } from 'lucide-react';

/**
 * Detailed measurement for one event (methodology v2): Estimate → Plan → Measure,
 * attendee travel survey, supplier data requests, plan vs actual, and the reporting pack.
 */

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
            <FootprintInputsForm inputs={inputs} set={set} />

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
            <ResultSummary result={result} />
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
