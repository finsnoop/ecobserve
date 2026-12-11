import React, { useEffect, useState } from 'react';
import { creditsApi } from '@/services/api';

/**
 * Carbon credit contributions for one event (P3-01). Credits are retired on a registry and
 * reported as a contribution, never as cancelling the measured footprint.
 */
const CreditContributions: React.FC<{ eventId: string; measuredKg: number | null }> = ({ eventId, measuredKg }) => {
  const [projects, setProjects] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [tons, setTons] = useState('');
  const [projectId, setProjectId] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    creditsApi.projects().then((r) => setProjects(r.data?.data || []));
    creditsApi.forEvent(eventId).then((r) => setPurchases(r.data?.data || []));
  }, [eventId]);

  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-gray-600">Reduce first. Credits fund projects outside your event; we retire them on the project's registry and show the serial on your report. They do not make the event "carbon neutral".</p>
      {measuredKg === null && <p className="text-xs text-gray-600">Save a Measure calculation first: credits are capped at the measured footprint.</p>}
      {!projects.length ? (
        <p className="text-xs text-gray-600">No registry-listed projects are available yet.</p>
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <select value={projectId ?? ''} onChange={(e) => setProjectId(Number(e.target.value) || null)} className="rounded-md border border-gray-300 px-2 py-1.5 bg-white">
            <option value="">Choose a project…</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.project_name ?? p.projectName} – R{Number(p.price_per_ton_zar ?? p.pricePerTonZar)}/t ({p.registry})</option>)}
          </select>
          <input inputMode="decimal" value={tons} onChange={(e) => setTons(e.target.value.replace(/[^\d.]/g, ''))} placeholder="Tonnes" className="w-24 rounded-md border border-gray-300 px-2 py-1.5" />
          <button
            disabled={!projectId || !Number(tons) || measuredKg === null}
            onClick={async () => {
              setMsg(null);
              const r = await creditsApi.buy(eventId, projectId!, Number(tons));
              if (r.data?.data?.authorizationUrl) window.location.assign(r.data.data.authorizationUrl);
              else setMsg(/not yet available/i.test(r.error || '') ? 'Credit purchasing is not available yet.' : r.error || 'Could not start the purchase');
            }}
            className="rounded-md bg-emerald-700 px-3 py-1.5 text-white disabled:opacity-50"
          >
            Pay and retire
          </button>
        </div>
      )}
      {msg && <p className="text-xs text-red-700">{msg}</p>}
      {purchases.length > 0 && (
        <ul className="text-xs space-y-1">
          {purchases.map((p) => (
            <li key={p.id}>
              {Number(p.tons_purchased)} t · {p.project_name} · <b>{p.status}</b>
              {p.registry_retirement_url && <> · <a href={p.registry_retirement_url} target="_blank" rel="noopener noreferrer" className="underline">serial {p.registry_retirement_serial}</a></>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default CreditContributions;
