import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeftRight, Calculator, Download, FolderOpen, Plus, Search, Trash2 } from 'lucide-react';
import { eventsApi, downloadAuthenticated } from '@/services/api';
import { GRID_COUNTRIES } from '@shared/factors';
import type { EventInputs } from '@/lib/carbonData';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge, Button, Card, EmptyState, Field, Notice, PageHeader } from './ui';
import { formatKg, MODE_LABEL, modeTone } from './format';

interface EventRow {
  id: string;
  name: string;
  start_date?: string | null;
  location?: string | null;
  attendee_count?: number | null;
  country_code?: string | null;
  created_at: string;
  green_score?: number | null;
  quick_carbon_kg?: string | number | null;
  latest_footprint_mode?: string | null;
  latest_footprint_kg?: string | number | null;
  latest_per_attendee_kg?: string | number | null;
  latest_data_quality?: number | null;
}

const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));

/** Saved quick-estimate inputs (event_carbon_data columns) → calculator inputs. */
function toQuickInputs(e: any): EventInputs | null {
  if (!e?.venue_type) return null;
  return {
    venue: { type: e.venue_type, size: e.venue_size, duration: Number(e.venue_duration) || 1, energySource: e.venue_energy_source },
    fnb: { guests: Number(e.fnb_guests) || 0, mealType: e.fnb_meal_type, beverages: e.fnb_beverages, catering: e.fnb_catering },
    transport: { attendees: Number(e.transport_attendees) || 0, avgDistance: Number(e.transport_avg_distance) || 0, transportMode: e.transport_mode, shuttleService: !!e.transport_shuttle_service },
    materials: { printedMaterials: e.materials_printed, decorations: e.materials_decorations, swagBags: !!e.materials_swag_bags, digitalAlternatives: !!e.materials_digital_alternatives },
  };
}

interface EventsListProps {
  onLoadEvent: (inputs: EventInputs) => void;
  onNavigate: (section: string) => void;
}

const EventsList: React.FC<EventsListProps> = ({ onLoadEvent, onNavigate }) => {
  const navigate = useNavigate();
  const [events, setEvents] = useState<EventRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'measure' | 'plan' | 'estimate' | 'none'>('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<EventRow | null>(null);
  const [form, setForm] = useState({ name: '', startDate: '', location: '', attendeeCount: '', countryCode: 'ZA' });
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    const r = await eventsApi.getAll();
    if (r.error) { setError(/tier|plan|upgrade/i.test(r.error) ? 'Saved events are available on the Planner plan and above.' : r.error); setEvents([]); return; }
    setError(null);
    setEvents((r.data?.events as EventRow[]) || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (events || []).filter((e) => {
      if (term && !`${e.name} ${e.location || ''}`.toLowerCase().includes(term)) return false;
      if (filter === 'none') return !e.latest_footprint_mode;
      if (filter !== 'all') return e.latest_footprint_mode === filter;
      return true;
    });
  }, [events, q, filter]);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 3 ? s : [...s, id]));
  const compareRows = (events || []).filter((e) => selected.includes(e.id));

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    const r = await eventsApi.create({
      name: form.name.trim(),
      startDate: form.startDate || undefined,
      location: form.location.trim() || undefined,
      attendeeCount: form.attendeeCount ? Number(form.attendeeCount) : undefined,
      countryCode: form.countryCode,
    });
    setCreating(false);
    if (r.error || !r.data?.event) { setError(r.error || 'Could not create the event'); setShowNew(false); return; }
    navigate(`/events/${r.data.event.id}/measure`);
  };

  const loadQuick = async (id: string) => {
    const r = await eventsApi.getById(id);
    const inputs = toQuickInputs(r.data?.event);
    if (!inputs) { setError('This event has no quick estimate to load. Open it to use detailed measurement.'); return; }
    onLoadEvent(inputs);
    onNavigate('calculator');
  };

  const remove = async (ev: EventRow) => {
    const r = await eventsApi.delete(ev.id);
    setConfirmDelete(null);
    if (r.error) { setError('Could not delete the event.'); return; }
    setSelected((s) => s.filter((x) => x !== ev.id));
    load();
  };

  const exportAs = async (f: 'csv' | 'xlsx') => {
    const err = await downloadAuthenticated(`/exports/events.${f}`, `ecobserve-events.${f}`);
    if (err) setError(err);
  };

  const filters: [typeof filter, string][] = [['all', 'All'], ['measure', 'Measured'], ['plan', 'Plan'], ['estimate', 'Estimate'], ['none', 'Not measured']];

  return (
    <div className="app-portal" data-tour="my-events-section">
      <PageHeader
        title="Events"
        description="Every event in your organisation, with its latest result."
        actions={<>
          <Button onClick={() => exportAs('csv')}><Download aria-hidden="true" />Export CSV</Button>
          <Button onClick={() => exportAs('xlsx')}><Download aria-hidden="true" />Export Excel</Button>
          <Button variant="primary" onClick={() => setShowNew(true)}><Plus aria-hidden="true" />New event</Button>
        </>}
      />

      {error && <div style={{ marginBottom: 16 }}><Notice tone="amber" icon={AlertTriangle}>{error}</Notice></div>}

      <Card flush>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', padding: '14px 16px', borderBottom: '1px solid var(--app-line)' }}>
          <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 340 }}>
            <Search size={15} aria-hidden="true" style={{ position: 'absolute', left: 11, top: 10, color: 'var(--app-soft)' }} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events" aria-label="Search events" className="app-input" style={{ paddingLeft: 32 }} />
          </div>
          <div className="app-seg" role="group" aria-label="Filter by result">
            {filters.map(([id, l]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{l}</button>)}
          </div>
          <div style={{ marginLeft: 'auto' }}>
            <Button size="sm" variant={selected.length >= 2 ? 'primary' : 'secondary'} disabled={selected.length < 2} onClick={() => setShowCompare(true)}>
              <ArrowLeftRight aria-hidden="true" />Compare{selected.length ? ` (${selected.length})` : ''}
            </Button>
          </div>
        </div>

        {events === null ? (
          <div className="app-empty"><p>Loading events…</p></div>
        ) : rows.length === 0 ? (
          events.length === 0 ? (
            <EmptyState icon={FolderOpen} title="No events yet" action={<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Button variant="primary" onClick={() => setShowNew(true)}><Plus aria-hidden="true" />New event</Button>
              <Button onClick={() => onNavigate('calculator')}><Calculator aria-hidden="true" />Quick estimate</Button>
            </div>}>
              Create an event to measure it in detail, or start with a quick estimate and save it.
            </EmptyState>
          ) : <EmptyState icon={Search} title="No matching events">Try another search or filter.</EmptyState>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="app-table">
              <thead>
                <tr>
                  <th style={{ width: 36 }}><span className="sr-only">Compare</span></th>
                  <th>Event</th>
                  <th className="hide-sm">Date</th>
                  <th className="r">Latest footprint</th>
                  <th className="r hide-sm">Per attendee</th>
                  <th className="hide-sm">Result</th>
                  <th className="r hide-sm">Quality</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => {
                  const kg = num(e.latest_footprint_kg) ?? num(e.quick_carbon_kg);
                  const f = formatKg(kg);
                  return (
                    <tr key={e.id}>
                      <td><input type="checkbox" className="app-check" style={{ width: 16, height: 16, accentColor: 'var(--app-accent)' }} checked={selected.includes(e.id)} onChange={() => toggle(e.id)} aria-label={`Compare ${e.name}`} disabled={!selected.includes(e.id) && selected.length >= 3} /></td>
                      <td>
                        <Link to={`/events/${e.id}/measure`} style={{ fontWeight: 600, color: 'inherit', textDecoration: 'none' }}>{e.name}</Link>
                        <div style={{ fontSize: 12, color: 'var(--app-muted)' }}>{[e.location, e.attendee_count ? `${Number(e.attendee_count).toLocaleString()} attendees` : null].filter(Boolean).join(' · ') || '—'}</div>
                      </td>
                      <td className="hide-sm" style={{ whiteSpace: 'nowrap' }}>{fmtDate(e.start_date)}</td>
                      <td className="r num" style={{ whiteSpace: 'nowrap' }}>{f.value} <span style={{ color: 'var(--app-muted)', fontSize: 12 }}>{f.unit}</span></td>
                      <td className="r num hide-sm">{num(e.latest_per_attendee_kg) !== null ? `${Number(e.latest_per_attendee_kg).toFixed(1)} kg` : '—'}</td>
                      <td className="hide-sm">
                        {e.latest_footprint_mode ? <Badge tone={modeTone(e.latest_footprint_mode)}>{MODE_LABEL[e.latest_footprint_mode] || e.latest_footprint_mode}</Badge>
                          : num(e.quick_carbon_kg) !== null ? <Badge tone="outline">Quick estimate</Badge> : <Badge tone="outline">Not measured</Badge>}
                      </td>
                      <td className="r num hide-sm">{e.latest_data_quality ?? '—'}</td>
                      <td className="r" style={{ whiteSpace: 'nowrap' }}>
                        {num(e.quick_carbon_kg) !== null && <Button size="sm" variant="ghost" className="hide-sm" onClick={() => loadQuick(e.id)}>Load estimate</Button>}
                        <Link className="app-btn app-btn--secondary app-btn--sm" to={`/events/${e.id}/measure`}>Measure</Link>
                        <Button size="sm" variant="ghost" icon aria-label={`Delete ${e.name}`} onClick={() => setConfirmDelete(e)}><Trash2 aria-hidden="true" /></Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent className="app-portal sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New event</DialogTitle>
            <DialogDescription>Create the event, then add data in detailed measurement.</DialogDescription>
          </DialogHeader>
          <form onSubmit={create} className="app-stack" style={{ gap: 14 }}>
            <Field label="Event name"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="app-input" placeholder="e.g. Africa Energy Forum 2027" autoFocus /></Field>
            <div className="app-grid app-grid--2" style={{ gap: 12 }}>
              <Field label="Start date"><input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="app-input" /></Field>
              <Field label="Expected attendees"><input inputMode="numeric" value={form.attendeeCount} onChange={(e) => setForm({ ...form, attendeeCount: e.target.value.replace(/\D/g, '') })} className="app-input" /></Field>
              <Field label="Venue or city"><input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="app-input" /></Field>
              <Field label="Country" hint="Sets the electricity grid factor"><select value={form.countryCode} onChange={(e) => setForm({ ...form, countryCode: e.target.value })} className="app-select">{GRID_COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></Field>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button onClick={() => setShowNew(false)}>Cancel</Button>
              <Button type="submit" variant="primary" disabled={!form.name.trim() || creating}>{creating ? 'Creating…' : 'Create and measure'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmDelete} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <DialogContent className="app-portal sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete {confirmDelete?.name}?</DialogTitle>
            <DialogDescription>This removes the event and all its calculations, survey responses and supplier data. It cannot be undone.</DialogDescription>
          </DialogHeader>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setConfirmDelete(null)}>Cancel</Button>
            <Button variant="danger" onClick={() => confirmDelete && remove(confirmDelete)}><Trash2 aria-hidden="true" />Delete event</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showCompare && compareRows.length >= 2} onOpenChange={setShowCompare}>
        <DialogContent className="app-portal sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Compare events</DialogTitle>
            <DialogDescription>Latest results side by side. Lower is better for emissions; higher is better for data quality.</DialogDescription>
          </DialogHeader>
          <div style={{ overflowX: 'auto' }}>
            <table className="app-table">
              <thead><tr><th />{compareRows.map((e) => <th key={e.id} className="r">{e.name}</th>)}</tr></thead>
              <tbody>
                {([
                  ['Latest footprint', (e: EventRow) => num(e.latest_footprint_kg), (v: number) => `${formatKg(v).value} ${formatKg(v).unit}`, 'min'],
                  ['Per attendee', (e: EventRow) => num(e.latest_per_attendee_kg), (v: number) => `${v.toFixed(1)} kg`, 'min'],
                  ['Data quality', (e: EventRow) => num(e.latest_data_quality), (v: number) => `${v} / 100`, 'max'],
                  ['Quick estimate', (e: EventRow) => num(e.quick_carbon_kg), (v: number) => `${formatKg(v).value} ${formatKg(v).unit}`, 'min'],
                  ['Attendees', (e: EventRow) => num(e.attendee_count), (v: number) => v.toLocaleString(), null],
                ] as [string, (e: EventRow) => number | null, (v: number) => string, 'min' | 'max' | null][]).map(([l, get, show, best]) => {
                  const vals = compareRows.map(get).filter((v): v is number => v !== null);
                  const target = best && vals.length > 1 ? (best === 'min' ? Math.min(...vals) : Math.max(...vals)) : null;
                  return (
                    <tr key={l}>
                      <td style={{ fontWeight: 500 }}>{l}</td>
                      {compareRows.map((e) => {
                        const v = get(e);
                        return <td key={e.id} className="r num">{v === null ? '—' : show(v)}{target !== null && v === target && <> <Badge tone="accent">Best</Badge></>}</td>;
                      })}
                    </tr>
                  );
                })}
                <tr><td style={{ fontWeight: 500 }}>Result type</td>{compareRows.map((e) => <td key={e.id} className="r">{e.latest_footprint_mode ? MODE_LABEL[e.latest_footprint_mode] : '—'}</td>)}</tr>
              </tbody>
            </table>
          </div>
          <p className="app-muted app-small">Compare like with like: an estimate and a measured result use different data.</p>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EventsList;
