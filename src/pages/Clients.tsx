import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
    <div className="min-h-screen bg-[#f6f4ee]">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <Link to="/" className="text-xs text-gray-500 underline">← Back to app</Link>
        <h1 className="text-2xl font-semibold text-gray-900 mt-1">Clients</h1>
        <p className="text-sm text-gray-600 mb-4">Group events by client, export a client's results, and share a read-only link with them.</p>
        {error && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}

        <div className="grid gap-4 md:grid-cols-[280px_1fr]">
          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <form onSubmit={async (e) => { e.preventDefault(); const r = await clientsApi.create(name); if (r.error) setError(r.error); else { setName(''); load(); } }} className="flex gap-2 mb-3">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New client name" className="min-w-0 flex-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
              <button disabled={!name.trim()} className="rounded-md bg-emerald-700 px-3 py-1.5 text-sm text-white disabled:opacity-50">Add</button>
            </form>
            <ul className="divide-y divide-gray-100">
              {clients.map((c) => (
                <li key={c.id}>
                  <button onClick={() => open(c)} className={`w-full py-2 text-left text-sm ${selected?.id === c.id ? 'font-semibold text-emerald-800' : ''}`}>{c.name} <span className="text-gray-500">({c.events})</span></button>
                </li>
              ))}
              {!clients.length && !error && <li className="py-2 text-sm text-gray-500">No clients yet.</li>}
            </ul>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4 min-w-0">
            {!selected ? <p className="text-sm text-gray-500">Choose a client. Assign events to a client from each event's Measure page.</p> : (
              <>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <h2 className="text-lg font-semibold flex-1">{selected.name}</h2>
                  {(['csv', 'xlsx'] as const).map((f) => (
                    <button key={f} onClick={async () => { const err = await downloadAuthenticated(`/exports/events.${f}?clientId=${selected.id}`, `${selected.name}.${f}`); if (err) setError(err); }} className="rounded-md border border-gray-300 px-2 py-1 text-xs">Export {f.toUpperCase()}</button>
                  ))}
                  <button onClick={async () => { const r = await clientsApi.shareLink(selected.id); if (r.data) setLink(`${window.location.origin}/client/${r.data.token}`); else setError(r.error || 'Failed'); }} className="rounded-md bg-emerald-700 px-2 py-1 text-xs text-white">Create share link</button>
                  <button onClick={async () => { await clientsApi.revokeLinks(selected.id); setLink(null); }} className="text-xs text-red-600 underline">Revoke links</button>
                  <button onClick={async () => { if (!window.confirm(`Delete client ${selected.name}? Events are kept.`)) return; await clientsApi.remove(selected.id); setSelected(null); load(); }} className="text-xs text-red-600 underline">Delete</button>
                </div>
                {link && (
                  <div className="mb-3 flex gap-2">
                    <input readOnly value={link} className="min-w-0 flex-1 rounded-md border border-gray-300 px-2 py-1 text-xs" aria-label="Share link" />
                    <button onClick={() => navigator.clipboard.writeText(link)} className="rounded-md border border-gray-300 px-2 py-1 text-xs">Copy</button>
                  </div>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-gray-500"><tr><th className="py-1">Event</th><th>Date</th><th>Result</th><th>CO₂e</th><th>Per attendee</th><th /></tr></thead>
                    <tbody>
                      {events.map((e) => (
                        <tr key={e.id} className="border-t border-gray-100">
                          <td className="py-1.5">{e.name}</td>
                          <td>{e.start_date ? new Date(e.start_date).toLocaleDateString() : ''}</td>
                          <td>{e.mode || (e.quick_estimate_kg ? 'quick estimate' : '–')}</td>
                          <td>{t(e.total_kg ?? e.quick_estimate_kg)}</td>
                          <td>{e.per_attendee_kg ? `${Number(e.per_attendee_kg).toFixed(1)} kg` : '–'}</td>
                          <td><Link to={`/events/${e.id}/measure`} className="text-xs underline">Open</Link></td>
                        </tr>
                      ))}
                      {!events.length && <tr><td colSpan={6} className="py-2 text-gray-500">No events assigned to this client.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Clients;
