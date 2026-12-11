import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { publicApi } from '@/services/api';

/**
 * Public form for a venue, caterer or other supplier to send primary data for an event
 * (production plan P2-02). Opened from a secure link; no account needed.
 */

type Field = [key: string, label: string, unit: string];
const SECTIONS: Record<string, { title: string; fields: Field[] }> = {
  energy: { title: 'Energy', fields: [['electricityKwh', 'Electricity used', 'kWh'], ['dieselLitres', 'Generator diesel', 'litres'], ['lpgLitres', 'LPG', 'litres'], ['gasKwh', 'Natural gas', 'kWh'], ['renewableSharePct', 'Share of electricity from certified renewables', '%']] },
  catering: { title: 'Meals served', fields: [['mealsBeef', 'With beef or lamb', 'meals'], ['mealsOtherMeat', 'With chicken or pork', 'meals'], ['mealsFish', 'With fish', 'meals'], ['mealsVegetarian', 'Vegetarian', 'meals'], ['mealsVegan', 'Vegan', 'meals']] },
  waste: { title: 'Waste (weighed)', fields: [['wasteLandfillKg', 'General waste to landfill', 'kg'], ['wasteFoodLandfillKg', 'Food waste to landfill', 'kg'], ['wasteRecyclingKg', 'Recycled', 'kg'], ['wasteCompostKg', 'Composted', 'kg'], ['foodDonatedKg', 'Surplus food donated', 'kg']] },
  water: { title: 'Water', fields: [['waterM3', 'Water used', 'm³']] },
  freight: { title: 'Freight', fields: [['freightTonnes', 'Weight carried', 'tonnes'], ['freightKm', 'Distance, one way', 'km']] },
};
const BY_TYPE: Record<string, string[]> = {
  venue: ['energy', 'waste', 'water'], caterer: ['catering', 'waste'], production: ['energy', 'freight'],
  logistics: ['freight'], waste: ['waste'], other: ['energy', 'catering', 'waste', 'water', 'freight'],
};

const SupplierDataRequest: React.FC = () => {
  const { token = '' } = useParams();
  const [info, setInfo] = useState<any>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [freightMode, setFreightMode] = useState('hgv');
  const [contactName, setContactName] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    publicApi.getSupplierRequest(token).then((r) => {
      if (r.data) { setInfo(r.data); if (r.data.status === 'submitted') setDone(true); }
      else setLoadError(r.error || 'Request not found');
    });
  }, [token]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const body: Record<string, unknown> = { contactName, evidenceNote };
    for (const [k, v] of Object.entries(values)) if (v !== '') body[k] = Number(v);
    if (values.freightTonnes) body.freightMode = freightMode;
    const res = await publicApi.submitSupplierRequest(token, body);
    setSubmitting(false);
    if (res.error) setError(res.error); else setDone(true);
  };

  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen bg-[#f6f4ee] px-4 py-10">
      <div className="mx-auto w-full max-w-xl rounded-2xl bg-white p-6 shadow-sm border border-gray-100">{children}</div>
    </div>
  );

  if (loadError) return shell(<p className="text-gray-700">{loadError}</p>);
  if (!info) return shell(<p className="text-gray-500" aria-busy="true">Loading…</p>);
  if (done) return shell(
    <div className="text-center">
      <h1 className="text-xl font-semibold text-gray-900 mb-2">Thank you</h1>
      <p className="text-gray-600">Your data has been sent to {info.organizationName} for {info.eventName}.</p>
    </div>
  );

  const sections = BY_TYPE[info.supplierType] || BY_TYPE.other;
  return shell(
    <form onSubmit={submit} className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-wide text-emerald-700 font-semibold">Sustainability data request</p>
        <h1 className="text-xl font-semibold text-gray-900 mt-1">{info.organizationName} asks {info.supplierName} for data on {info.eventName}</h1>
        {info.message && <p className="text-sm text-gray-600 mt-2 whitespace-pre-line">{info.message}</p>}
        <p className="text-sm text-gray-500 mt-2">Fill in what you have measured or invoiced; leave the rest blank.</p>
      </div>

      {sections.map((key) => (
        <fieldset key={key} className="space-y-2">
          <legend className="text-sm font-semibold text-gray-900">{SECTIONS[key].title}</legend>
          {SECTIONS[key].fields.map(([k, label, unit]) => (
            <label key={k} className="flex items-center gap-3">
              <span className="flex-1 text-sm text-gray-700">{label}</span>
              <input inputMode="decimal" value={values[k] ?? ''} onChange={(e) => setValues({ ...values, [k]: e.target.value.replace(/[^\d.]/g, '') })} className="w-32 rounded-lg border border-gray-300 px-3 py-2 text-right" aria-label={label} />
              <span className="w-14 text-xs text-gray-500">{unit}</span>
            </label>
          ))}
          {key === 'freight' && (
            <label className="flex items-center gap-3">
              <span className="flex-1 text-sm text-gray-700">Transport type</span>
              <select value={freightMode} onChange={(e) => setFreightMode(e.target.value)} className="w-32 rounded-lg border border-gray-300 px-2 py-2 bg-white">
                <option value="hgv">Truck</option><option value="van">Van</option><option value="rail">Rail</option><option value="sea">Sea</option><option value="air">Air</option>
              </select>
              <span className="w-14" />
            </label>
          )}
        </fieldset>
      ))}

      <label className="block">
        <span className="text-sm font-medium text-gray-800">Where do these figures come from?</span>
        <textarea value={evidenceNote} onChange={(e) => setEvidenceNote(e.target.value)} rows={2} placeholder="e.g. meter readings 1–3 May, waste contractor weigh-bridge tickets" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2" />
      </label>
      <label className="block">
        <span className="text-sm font-medium text-gray-800">Your name</span>
        <input value={contactName} onChange={(e) => setContactName(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2" />
      </label>

      {error && <p className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={submitting} className="w-full rounded-lg bg-emerald-700 py-3 text-white font-medium disabled:opacity-50">
        {submitting ? 'Sending…' : 'Send data'}
      </button>
    </form>
  );
};

export default SupplierDataRequest;
