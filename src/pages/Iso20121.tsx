import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { isoApi, downloadAuthenticated } from '@/services/api';

const KIND_LABELS: Record<string, string> = {
  policy: 'Sustainability policy', issue: 'Issue', stakeholder: 'Interested party', objective: 'Objective',
  evidence: 'Evidence', audit: 'Internal audit', review: 'Management review', lesson: 'Lesson learnt', legacy: 'Legacy',
};
const STATUS = ['open', 'in_progress', 'done', 'not_applicable'];

/** ISO 20121:2024 management-system workspace (production plan P3-02). */
const Iso20121: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading } = useAuth();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ kind: 'issue', title: '', details: '', owner: '', dueDate: '', evidenceUrl: '', status: 'open' });

  const load = useCallback(async () => {
    const r = await isoApi.list();
    if (r.data) setData(r.data);
    else setError(/tier/i.test(r.error || '') ? 'The ISO 20121 module is available on Impact Leader and Enterprise plans.' : r.error || 'Could not load');
  }, []);
  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) { navigate('/login?redirect=/iso20121'); return; }
    load();
  }, [isAuthenticated, isLoading, navigate, load]);

  return (
    <div className="min-h-screen bg-[#f6f4ee]">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <Link to="/" className="text-xs text-gray-500 underline">← Back to app</Link>
        <h1 className="text-2xl font-semibold text-gray-900 mt-1">ISO 20121:2024 workspace</h1>
        <p className="text-sm text-gray-600 mb-4">Keep the records an ISO 20121 certification body asks for. EcobServe organises the evidence; certification is granted only by an accredited body.</p>
        {error && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        {data && (
          <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
            <div className="space-y-4 min-w-0">
              <form onSubmit={async (e) => { e.preventDefault(); const r = await isoApi.create(form); if (r.error) setError(r.error); else { setForm({ ...form, title: '', details: '', evidenceUrl: '' }); load(); } }} className="rounded-xl border border-gray-200 bg-white p-4 grid gap-2 sm:grid-cols-3">
                <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} className="rounded-md border border-gray-300 px-2 py-1.5 text-sm bg-white">{Object.entries(KIND_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Title" className="sm:col-span-2 rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
                <textarea value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} placeholder="Details" rows={2} className="sm:col-span-3 rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
                <input value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} placeholder="Owner" className="rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
                <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
                <input value={form.evidenceUrl} onChange={(e) => setForm({ ...form, evidenceUrl: e.target.value })} placeholder="Evidence link (optional)" className="rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
                <button disabled={!form.title.trim()} className="sm:col-span-3 rounded-md bg-emerald-700 py-2 text-sm text-white disabled:opacity-50">Add record</button>
              </form>
              <div className="rounded-xl border border-gray-200 bg-white p-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-gray-500"><tr><th className="py-1">Type</th><th>Title</th><th>Owner</th><th>Due</th><th>Status</th><th /></tr></thead>
                  <tbody>
                    {data.records.map((r: any) => (
                      <tr key={r.id} className="border-t border-gray-100 align-top">
                        <td className="py-1.5 whitespace-nowrap">{KIND_LABELS[r.kind]}</td>
                        <td>{r.title}{r.evidence_url && <> · <a href={r.evidence_url} target="_blank" rel="noopener noreferrer" className="underline text-xs">evidence</a></>}</td>
                        <td>{r.owner || ''}</td>
                        <td>{r.due_date ? new Date(r.due_date).toLocaleDateString() : ''}</td>
                        <td>
                          <select value={r.status} onChange={async (e) => { await isoApi.update(r.id, { kind: r.kind, title: r.title, details: r.details, owner: r.owner, dueDate: r.due_date?.slice?.(0, 10), evidenceUrl: r.evidence_url, status: e.target.value }); load(); }} className="rounded border border-gray-300 px-1 py-0.5 text-xs bg-white">
                            {STATUS.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                          </select>
                        </td>
                        <td><button onClick={async () => { await isoApi.remove(r.id); load(); }} className="text-xs text-red-600 underline">Delete</button></td>
                      </tr>
                    ))}
                    {!data.records.length && <tr><td colSpan={6} className="py-2 text-gray-500">No records yet. Start with your sustainability policy and the issues you have identified.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
            <aside className="rounded-xl border border-gray-200 bg-white p-4 h-fit">
              <h2 className="text-sm font-semibold">Readiness: {data.metCount} of {data.total}</h2>
              <ul className="mt-2 space-y-2 text-xs">
                {data.readiness.map((x: any) => (
                  <li key={x.kind + x.clause} className={x.met ? 'text-emerald-800' : 'text-gray-700'}>
                    {x.met ? '✓' : '○'} <b>{x.clause}</b> – {x.requirement} ({x.done}/{x.minimum} done)
                  </li>
                ))}
              </ul>
              <button onClick={async () => { const err = await downloadAuthenticated('/iso20121/evidence-pack.xlsx', 'iso20121-evidence-pack.xlsx'); if (err) setError(err); }} className="mt-3 w-full rounded-md border border-gray-300 py-2 text-sm">Download evidence pack (Excel)</button>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};

export default Iso20121;
