import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Copy, Download, Link2, Plus, Trash2, Users, FolderOpen, AlertTriangle } from 'lucide-react';
import AppShell from '@/components/app/AppShell';
import { Badge, Button, Card, EmptyState, Notice, PageHeader } from '@/components/app/ui';
import { useAuth } from '@/contexts/AuthContext';
import { clientsApi, downloadAuthenticated } from '@/services/api';

/** Client workspaces for agencies (production plan P2-07). */
const Clients: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading } = useAuth();
  const [clients, setClients] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<any | null>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await clientsApi.list();
    if (r.data) setClients(r.data.clients);
    else setError(/tier/i.test(r.error || '') ? 'Client workspaces are available on Impact Leader and Enterprise plans.' : r.error || 'Could not load clients');
  }, []);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) { navigate('/login?redirect=/clients'); return; }
    load();
  }, [isAuthenticated, isLoading, navigate, load]);

  const open = async (c: any) => {
    setSelected(c); setLink(null);
    const r = await clientsApi.events(c.id);
    setEvents(r.data?.events || []);
  };

  const t = (kg: any) => (kg === null || kg === undefined ? '–' : `${(Number(kg) / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })} t`);

  return (
    <AppShell active="clients" title="Clients">
      <PageHeader title="Clients" description="Group events by client, export a client's results, and share a read-only link with them." />
      {error && <div style={{ marginBottom: 16 }}><Notice tone="amber" icon={AlertTriangle}>{error}</Notice></div>}

      <div className="app-grid" style={{ gridTemplateColumns: 'minmax(0, 300px) minmax(0, 1fr)', alignItems: 'start' }} data-clients-grid>
        <Card title="All clients" description={`${clients.length} client${clients.length === 1 ? '' : 's'}`} flush>
          <form onSubmit={async (e) => { e.preventDefault(); const r = await clientsApi.create(name); if (r.error) setError(r.error); else { setName(''); load(); } }} style={{ display: 'flex', gap: 8, padding: 16, borderBottom: '1px solid var(--app-line)' }}>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New client name" className="app-input" aria-label="New client name" />
            <Button type="submit" variant="primary" disabled={!name.trim()}><Plus aria-hidden="true" />Add</Button>
          </form>
          <ul className="app-list" style={{ padding: 6 }}>
            {clients.map((c) => (
              <li key={c.id} style={{ padding: 0, border: 0 }}>
                <button type="button" onClick={() => open(c)} className="app-nav__item" aria-current={selected?.id === c.id ? 'page' : undefined} style={{ justifyContent: 'space-between' }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
                  <Badge>{c.events} event{Number(c.events) === 1 ? '' : 's'}</Badge>
                </button>
              </li>
            ))}
            {!clients.length && !error && <li className="app-muted" style={{ border: 0 }}>No clients yet. Add your first one above.</li>}
          </ul>
        </Card>

        {!selected ? (
          <Card>
            <EmptyState icon={Users} title="Choose a client">Pick a client on the left to see their events, export results or share a read-only link. Assign events to a client from each event's Reports & sharing tab.</EmptyState>
          </Card>
        ) : (
          <Card
            title={selected.name}
            description={`${events.length} event${events.length === 1 ? '' : 's'} assigned`}
            flush
            actions={
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                {(['csv', 'xlsx'] as const).map((f) => (
                  <Button key={f} size="sm" onClick={async () => { const err = await downloadAuthenticated(`/exports/events.${f}?clientId=${selected.id}`, `${selected.name}.${f}`); if (err) setError(err); }}><Download aria-hidden="true" />Export {f.toUpperCase()}</Button>
                ))}
                <Button size="sm" variant="primary" onClick={async () => { const r = await clientsApi.shareLink(selected.id); if (r.data) setLink(`${window.location.origin}/client/${r.data.token}`); else setError(r.error || 'Failed'); }}><Link2 aria-hidden="true" />Create share link</Button>
              </div>
            }
          >
            {link && (
              <div style={{ display: 'flex', gap: 8, padding: 16, borderBottom: '1px solid var(--app-line)', background: 'var(--app-accent-soft)' }}>
                <input readOnly value={link} className="app-input" aria-label="Share link" />
                <Button onClick={() => navigator.clipboard.writeText(link)}><Copy aria-hidden="true" />Copy</Button>
              </div>
            )}
            {events.length === 0 ? (
              <EmptyState icon={FolderOpen} title="No events assigned">Open an event, go to Reports & sharing, and choose this client.</EmptyState>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="app-table">
                  <thead><tr><th>Event</th><th className="hide-sm">Date</th><th>Result</th><th className="r">CO₂e</th><th className="r hide-sm">Per attendee</th><th aria-label="Actions" /></tr></thead>
                  <tbody>
                    {events.map((e) => (
                      <tr key={e.id}>
                        <td style={{ fontWeight: 600 }}>{e.name}</td>
                        <td className="hide-sm">{e.start_date ? new Date(e.start_date).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—'}</td>
                        <td>{e.mode ? <Badge tone={e.mode === 'measure' ? 'accent' : e.mode === 'plan' ? 'olive' : 'amber'}>{e.mode}</Badge> : e.quick_estimate_kg ? <Badge tone="outline">quick estimate</Badge> : '—'}</td>
                        <td className="r num">{t(e.total_kg ?? e.quick_estimate_kg)}</td>
                        <td className="r num hide-sm">{e.per_attendee_kg ? `${Number(e.per_attendee_kg).toFixed(1)} kg` : '–'}</td>
                        <td className="r"><Link className="app-btn app-btn--secondary app-btn--sm" to={`/events/${e.id}/measure`}>Open</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, padding: '12px 16px', borderTop: '1px solid var(--app-line)', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <Button size="sm" variant="ghost" onClick={async () => { await clientsApi.revokeLinks(selected.id); setLink(null); }}>Revoke links</Button>
              <Button size="sm" variant="danger" onClick={async () => { if (!window.confirm(`Delete client ${selected.name}? Events are kept.`)) return; await clientsApi.remove(selected.id); setSelected(null); load(); }}><Trash2 aria-hidden="true" />Delete</Button>
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
};

export default Clients;
