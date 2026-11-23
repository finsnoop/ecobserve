import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Circle, Download, Plus, Trash2, ShieldCheck } from 'lucide-react';
import AppShell from '@/components/app/AppShell';
import { Badge, Button, Card, EmptyState, Field, Notice, PageHeader } from '@/components/app/ui';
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

  const statusTone = (st: string) => (st === 'done' ? 'accent' : st === 'in_progress' ? 'amber' : 'outline') as 'accent' | 'amber' | 'outline';

  return (
    <AppShell active="iso20121" title="ISO 20121">
      <PageHeader
        title="ISO 20121:2024 workspace"
        description="Keep the records an ISO 20121 certification body asks for. EcobServe organises the evidence; certification is granted only by an accredited body."
        actions={data ? <Button onClick={async () => { const err = await downloadAuthenticated('/iso20121/evidence-pack.xlsx', 'iso20121-evidence-pack.xlsx'); if (err) setError(err); }}><Download aria-hidden="true" />Download evidence pack (Excel)</Button> : undefined}
      />
      {error && <div style={{ marginBottom: 16 }}><Notice tone="amber" icon={AlertTriangle}>{error}</Notice></div>}
      {data && (
        <div className="app-split">
          <div className="app-stack" style={{ minWidth: 0 }}>
            <Card title="Add a record">
              <form onSubmit={async (e) => { e.preventDefault(); const r = await isoApi.create(form); if (r.error) setError(r.error); else { setForm({ ...form, title: '', details: '', evidenceUrl: '' }); load(); } }} className="app-stack" style={{ gap: 12 }}>
                <div className="app-grid" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 2fr)', gap: 12 }}>
                  <Field label="Type"><select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} className="app-select">{Object.entries(KIND_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
                  <Field label="Title"><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Title" className="app-input" /></Field>
                </div>
                <Field label="Details"><textarea value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} placeholder="Details" rows={2} className="app-textarea" /></Field>
                <div className="app-form-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                  <Field label="Owner"><input value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} placeholder="Owner" className="app-input" /></Field>
                  <Field label="Due date"><input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="app-input" /></Field>
                  <Field label="Evidence link"><input value={form.evidenceUrl} onChange={(e) => setForm({ ...form, evidenceUrl: e.target.value })} placeholder="Optional" className="app-input" /></Field>
                </div>
                <div><Button type="submit" variant="primary" disabled={!form.title.trim()}><Plus aria-hidden="true" />Add record</Button></div>
              </form>
            </Card>

            <Card title="Records" description={`${data.records.length} record${data.records.length === 1 ? '' : 's'}`} flush>
              {!data.records.length ? (
                <EmptyState icon={ShieldCheck} title="No records yet">Start with your sustainability policy and the issues you have identified.</EmptyState>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="app-table">
                    <thead><tr><th>Type</th><th>Title</th><th className="hide-sm">Owner</th><th className="hide-sm">Due</th><th>Status</th><th aria-label="Actions" /></tr></thead>
                    <tbody>
                      {data.records.map((r: any) => (
                        <tr key={r.id}>
                          <td style={{ whiteSpace: 'nowrap' }}><Badge tone={statusTone(r.status)}>{KIND_LABELS[r.kind]}</Badge></td>
                          <td><div style={{ fontWeight: 500 }}>{r.title}</div>{r.evidence_url && <a href={r.evidence_url} target="_blank" rel="noopener noreferrer" className="app-link app-small">Evidence</a>}</td>
                          <td className="hide-sm">{r.owner || '—'}</td>
                          <td className="hide-sm" style={{ whiteSpace: 'nowrap' }}>{r.due_date ? new Date(r.due_date).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—'}</td>
                          <td>
                            <select aria-label={`Status of ${r.title}`} value={r.status} onChange={async (e) => { await isoApi.update(r.id, { kind: r.kind, title: r.title, details: r.details, owner: r.owner, dueDate: r.due_date?.slice?.(0, 10), evidenceUrl: r.evidence_url, status: e.target.value }); load(); }} className="app-select" style={{ height: 30, width: 'auto', fontSize: 12.5 }}>
                              {STATUS.map((st) => <option key={st} value={st}>{st.replace('_', ' ')}</option>)}
                            </select>
                          </td>
                          <td className="r"><Button size="sm" variant="ghost" aria-label={`Delete ${r.title}`} onClick={async () => { await isoApi.remove(r.id); load(); }}><Trash2 aria-hidden="true" /></Button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          <aside>
            <Card title={`Readiness: ${data.metCount} of ${data.total}`} description="Records the standard expects, by clause" flush>
              <div style={{ padding: '0 20px 12px' }}><div className="app-progress"><span style={{ width: `${(data.metCount / Math.max(1, data.total)) * 100}%` }} /></div></div>
              <ul className="app-list">
                {data.readiness.map((x: any) => (
                  <li key={x.kind + x.clause} style={{ alignItems: 'flex-start', padding: '10px 20px' }}>
                    {x.met ? <CheckCircle2 size={17} color="var(--app-accent)" style={{ flex: 'none', marginTop: 1 }} aria-label="Met" /> : <Circle size={17} color="var(--app-soft)" style={{ flex: 'none', marginTop: 1 }} aria-label="Not met" />}
                    <div style={{ fontSize: 13 }}>
                      <div><b>{x.clause}</b> {x.requirement}</div>
                      <div className="app-muted app-small">{x.done} of {x.minimum} done</div>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </aside>
        </div>
      )}
    </AppShell>
  );
};

export default Iso20121;
