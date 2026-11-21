import React, { useState } from 'react';
import { Check, Loader2, Save, FolderOpen } from 'lucide-react';
import { EventInputs, FootprintResult, getScoreTier } from '@/lib/carbonData';
import { eventsApi } from '@/services/api';
import { useSettings } from '@/contexts/SettingsContext';
import './journey.css';

const fmtNum = (n: number, d = 0) => n.toLocaleString(undefined, { maximumFractionDigits: d });

interface Props {
  result: FootprintResult;
  inputs: EventInputs;
  hasCalculated: boolean;
  savedEventName?: string;
  onSaved: (eventId: string, name: string) => void;
  onNavigate: (section: string) => void;
}

/** Step 4: save the current calculation as an event (Planner and above). */
const SaveEventPanel: React.FC<Props> = ({ result, inputs, hasCalculated, savedEventName, onSaved, onNavigate }) => {
  const { convertValue, getUnit } = useSettings();
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [location, setLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState<string | null>(null);

  const attendees = Math.max(inputs.fnb.guests || 0, inputs.transport.attendees || 0);
  const tier = getScoreTier(result.greenScore);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Give your event a name.'); return; }
    setSaving(true);
    setError(null);
    const created = await eventsApi.create({
      name: name.trim(),
      eventType: inputs.venue.type === 'virtual' ? 'virtual' : 'general',
      attendeeCount: attendees,
      startDate: date || undefined,
      endDate: date || undefined,
      location: location.trim() || undefined,
    });
    const eventId = created.data?.event?.id;
    if (!eventId) { setSaving(false); setError(created.error || 'We could not save this event. Please try again.'); return; }
    // The server recalculates totals and the green score from these inputs.
    const carbon = await eventsApi.saveCarbonData(eventId, {
      venue_inputs: inputs.venue, fnb_inputs: inputs.fnb, transport_inputs: inputs.transport, materials_inputs: inputs.materials,
    });
    setSaving(false);
    if (carbon.error) {
      setError('The event was created, but its footprint could not be saved. Open it from My Events and try again.');
      return;
    }
    setJustSaved(name.trim());
    onSaved(eventId, name.trim());
    setName(''); setDate(''); setLocation('');
  };

  const savedName = justSaved || savedEventName;

  return (
    <section className="jr-panel" aria-labelledby="save-title">
      <div className="jr-panel-inner">
        <span className="jr-kicker">Step 4 · Save</span>
        <h2 id="save-title">Save and track your event</h2>
        <p className="jr-lede">Saving keeps this calculation in your workspace, lets you compare it with other events, and makes it eligible for a verifiable certificate.</p>

        {!hasCalculated ? (
          <div className="jr-empty">
            <p>Measure your event first, then come back here to save it.</p>
            <button type="button" className="jr-btn" onClick={() => onNavigate('calculator')}>Open the calculator</button>
          </div>
        ) : (
          <div className="jr-save-grid">
            <dl className="jr-summary" aria-label="What will be saved">
              <div><dt>Carbon</dt><dd>{fmtNum(convertValue(result.carbonKg, 'weight'), 1)} {getUnit('weight')} CO₂e</dd></div>
              <div><dt>Water</dt><dd>{fmtNum(convertValue(result.waterLiters, 'volume'))} {getUnit('volume')}</dd></div>
              <div><dt>Waste</dt><dd>{fmtNum(convertValue(result.wasteKg, 'weight'), 1)} {getUnit('weight')}</dd></div>
              <div><dt>Green score</dt><dd>{result.greenScore} · {tier.name}</dd></div>
              <div><dt>Attendees</dt><dd>{attendees.toLocaleString()}</dd></div>
            </dl>

            <form className="jr-form" onSubmit={save} noValidate>
              <label htmlFor="save-name">Event name <span aria-hidden="true">*</span></label>
              <input id="save-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Annual Partner Summit" required aria-invalid={!!error && !name.trim()} />
              <div className="jr-form-row">
                <div>
                  <label htmlFor="save-date">Date <small>(optional)</small></label>
                  <input id="save-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="save-location">Location <small>(optional)</small></label>
                  <input id="save-location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Cape Town" />
                </div>
              </div>
              {error && <p className="jr-error" role="alert">{error}</p>}
              <button type="submit" className="jr-btn" disabled={saving}>
                {saving ? <><Loader2 size={16} className="jr-spin" aria-hidden="true" /> Saving…</> : <><Save size={16} aria-hidden="true" /> Save event</>}
              </button>
            </form>
          </div>
        )}

        {savedName && (
          <div className="jr-success" role="status">
            <Check size={18} aria-hidden="true" />
            <div>
              <b>“{savedName}” is saved.</b>
              <p>You can open it any time from My Events. Next, create its certificate.</p>
            </div>
            <button type="button" className="jr-link" onClick={() => onNavigate('myevents')}><FolderOpen size={15} aria-hidden="true" /> My Events</button>
          </div>
        )}
      </div>
    </section>
  );
};

export default SaveEventPanel;
