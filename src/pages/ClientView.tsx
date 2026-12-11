import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { clientsApi } from '@/services/api';

/** Read-only results page an agency shares with its client (P2-07). */
const ClientView: React.FC = () => {
  const { token = '' } = useParams();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { clientsApi.publicView(token).then((r) => (r.data ? setData(r.data) : setError(r.error || 'Not found'))); }, [token]);
  const t = (kg: any) => (kg === null || kg === undefined ? '–' : `${(Number(kg) / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })} t`);

  return (
    <div className="min-h-screen bg-[#f6f4ee] px-4 py-10">
      <div className="mx-auto max-w-4xl rounded-2xl border border-gray-100 bg-white p-6">
        {error && <p className="text-gray-700">{error}</p>}
        {!data && !error && <p aria-busy="true">Loading…</p>}
        {data && (
          <>
            <p className="text-xs uppercase tracking-wide text-emerald-700 font-semibold">Event sustainability results</p>
            <h1 className="text-2xl font-semibold text-gray-900 mt-1">{data.clientName}</h1>
            <p className="text-sm text-gray-600 mb-4">Shared by {data.organizationName}. Read-only; calculated with EcobServe from data supplied by the organiser. Not third-party verified.</p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-gray-500"><tr><th className="py-1">Event</th><th>Date</th><th>Result type</th><th>CO₂e</th><th>Per attendee</th><th>Data quality</th></tr></thead>
                <tbody>
                  {data.events.map((e: any) => (
                    <tr key={e.id} className="border-t border-gray-100">
                      <td className="py-1.5">{e.name}</td>
                      <td>{e.start_date ? new Date(e.start_date).toLocaleDateString() : ''}</td>
                      <td>{e.mode === 'measure' ? 'Measured' : e.mode === 'plan' ? 'Planned' : e.mode === 'estimate' ? 'Estimate' : e.quick_estimate_kg ? 'Quick estimate' : '–'}</td>
                      <td>{t(e.total_kg ?? e.quick_estimate_kg)}</td>
                      <td>{e.per_attendee_kg ? `${Number(e.per_attendee_kg).toFixed(1)} kg` : '–'}</td>
                      <td>{e.data_quality_score ?? '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ClientView;
