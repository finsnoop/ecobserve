import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { publicApi } from '@/services/api';

/**
 * Public, anonymous attendee travel survey (production plan P1-03).
 * Linked from registration emails or a QR code at the venue. No login, no personal data.
 */

const MODE_GROUPS: Array<{ label: string; modes: Array<[string, string]> }> = [
  { label: 'Walk, cycle or public transport', modes: [['walk_cycle', 'Walked or cycled'], ['light_rail', 'Gautrain, metro, tram or light rail'], ['bus', 'Bus'], ['minibus_taxi', 'Minibus taxi'], ['coach', 'Coach'], ['rail_national', 'Train (national)'], ['rail_international', 'Train (international)']] },
  { label: 'Road', modes: [['car_petrol', 'Car – petrol'], ['car_diesel', 'Car – diesel'], ['car_hybrid', 'Car – hybrid'], ['car_electric', 'Car – electric'], ['car_unknown', 'Car – not sure of fuel'], ['taxi', 'Taxi or ride-hailing'], ['motorbike', 'Motorbike']] },
  { label: 'Flight', modes: [['flight_domestic', 'Domestic flight'], ['flight_short_economy', 'Regional flight – economy'], ['flight_short_business', 'Regional flight – business'], ['flight_long_economy', 'Long-haul – economy'], ['flight_long_premium', 'Long-haul – premium economy'], ['flight_long_business', 'Long-haul – business'], ['flight_long_first', 'Long-haul – first']] },
];

const DISTANCE_BANDS: Array<[string, number]> = [
  ['Under 5 km', 3], ['5–20 km', 12], ['20–50 km', 35], ['50–200 km', 125], ['200–500 km', 350],
  ['500–1,500 km', 1000], ['1,500–4,000 km', 2750], ['4,000–8,000 km', 6000], ['Over 8,000 km', 10000],
];

const isCar = (m: string) => m.startsWith('car_');

const TravelSurvey: React.FC = () => {
  const { token = '' } = useParams();
  const [info, setInfo] = useState<any>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mode, setMode] = useState('');
  const [km, setKm] = useState('');
  const [band, setBand] = useState('');
  const [returnTrip, setReturnTrip] = useState(true);
  const [occupancy, setOccupancy] = useState('1');
  const [nights, setNights] = useState('0');
  const [hotelCountry, setHotelCountry] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    publicApi.getSurvey(token).then((r) => {
      if (r.data) { setInfo(r.data); setHotelCountry(r.data.country || ''); }
      else setLoadError(r.error || 'Survey not found');
    });
  }, [token]);

  const oneWayKm = km ? Number(km) : band ? Number(band) : NaN;
  const canSubmit = !!mode && Number.isFinite(oneWayKm) && oneWayKm >= 0 && !submitting;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    const res = await publicApi.submitSurvey(token, {
      mode, oneWayKm, returnTrip,
      carOccupancy: isCar(mode) ? Number(occupancy) || 1 : undefined,
      hotelNights: Number(nights) || 0,
      hotelCountry: Number(nights) > 0 && hotelCountry ? hotelCountry.toUpperCase() : undefined,
    });
    setSubmitting(false);
    if (res.error) setError(res.error);
    else setDone(true);
  };

  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen bg-[#f6f4ee] px-4 py-10">
      <div className="mx-auto w-full max-w-lg rounded-2xl bg-white p-6 shadow-sm border border-gray-100">{children}</div>
    </div>
  );

  if (loadError) return shell(<p className="text-gray-700">{loadError}</p>);
  if (!info) return shell(<p className="text-gray-500" aria-busy="true">Loading…</p>);
  if (!info.isOpen) return shell(<p className="text-gray-700">This travel survey for {info.eventName} is closed. Thank you.</p>);
  if (done) return shell(
    <div className="text-center">
      <h1 className="text-xl font-semibold text-gray-900 mb-2">Thank you</h1>
      <p className="text-gray-600">Your answer helps {info.eventName} measure and reduce its travel emissions.</p>
    </div>
  );

  return shell(
    <form onSubmit={submit} className="space-y-5">
      <div>
        <p className="text-xs uppercase tracking-wide text-emerald-700 font-semibold">Travel survey · 1 minute</p>
        <h1 className="text-xl font-semibold text-gray-900 mt-1">How did you travel to {info.eventName}?</h1>
        <p className="text-sm text-gray-500 mt-1">Anonymous. We don't ask for your name or email.</p>
      </div>

      <label className="block">
        <span className="text-sm font-medium text-gray-800">Main way you travelled</span>
        <select value={mode} onChange={(e) => setMode(e.target.value)} required className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5 bg-white">
          <option value="">Choose…</option>
          {MODE_GROUPS.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.modes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </optgroup>
          ))}
        </select>
      </label>

      <fieldset>
        <legend className="text-sm font-medium text-gray-800">Distance from where you started, one way</legend>
        <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <select value={band} onChange={(e) => { setBand(e.target.value); setKm(''); }} className="rounded-lg border border-gray-300 px-3 py-2.5 bg-white" aria-label="Distance band">
            <option value="">Pick a range…</option>
            {DISTANCE_BANDS.map(([l, v]) => <option key={l} value={v}>{l}</option>)}
          </select>
          <input inputMode="decimal" value={km} onChange={(e) => { setKm(e.target.value.replace(/[^\d.]/g, '')); setBand(''); }} placeholder="…or exact km" className="rounded-lg border border-gray-300 px-3 py-2.5" aria-label="Exact distance in km" />
        </div>
      </fieldset>

      <label className="flex items-center gap-2 text-sm text-gray-800">
        <input type="checkbox" checked={returnTrip} onChange={(e) => setReturnTrip(e.target.checked)} />
        I'm making the return journey the same way
      </label>

      {isCar(mode) && (
        <label className="block">
          <span className="text-sm font-medium text-gray-800">People in the car, including you</span>
          <select value={occupancy} onChange={(e) => setOccupancy(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5 bg-white">
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-sm font-medium text-gray-800">Hotel nights for this event</span>
          <input type="number" min={0} max={60} value={nights} onChange={(e) => setNights(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5" />
        </label>
        {Number(nights) > 0 && (
          <label className="block">
            <span className="text-sm font-medium text-gray-800">Hotel country</span>
            <input maxLength={2} value={hotelCountry} onChange={(e) => setHotelCountry(e.target.value.toUpperCase())} placeholder="ZA" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5 uppercase" />
          </label>
        )}
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={!canSubmit} className="w-full rounded-lg bg-emerald-700 py-3 text-white font-medium disabled:opacity-50">
        {submitting ? 'Sending…' : 'Submit'}
      </button>
    </form>
  );
};

export default TravelSurvey;
