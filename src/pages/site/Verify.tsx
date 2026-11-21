import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ShieldCheck, ShieldAlert, ArrowRight, Loader2, Search } from 'lucide-react';
import { SiteLayout, PageHero } from '@/components/site/SiteChrome';
import { CertificateView, CertificateViewData } from '@/components/site/CertificateView';

const API_URL = import.meta.env.VITE_API_URL || '/api';
const NUMBER_RE = /^ESC-\d{6}-[0-9A-F]{8}$/;

interface ApiCertificate {
  certificateNumber: string;
  issuedDate: string;
  score: number;
  carbonKg: number;
  waterLiters: number | null;
  wasteKg: number | null;
  snapshot: {
    eventName: string; organizationName: string; location: string | null;
    startDate: string | null; endDate: string | null; attendees: number; tier: string;
    breakdown: { venue: number; fnb: number; transport: number; materials: number };
  };
}

const fmt = (n: number, d = 0) => n.toLocaleString(undefined, { maximumFractionDigits: d });
const longDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const mass = (kg: number) => (kg >= 1000 ? `${fmt(kg / 1000, 1)} t` : `${fmt(kg)} kg`);

function toView(c: ApiCertificate): CertificateViewData {
  const s = c.snapshot;
  const per = (v: number, u: string) => (s.attendees > 0 ? `${fmt(v / s.attendees, 1)} ${u} per attendee` : '');
  const dates = s.startDate ? [longDate(s.startDate), s.endDate && s.endDate !== s.startDate ? longDate(s.endDate) : null].filter(Boolean).join(' – ') : null;
  return {
    number: c.certificateNumber,
    issued: longDate(c.issuedDate),
    organisation: s.organizationName,
    eventName: s.eventName,
    meta: [s.attendees ? `${s.attendees.toLocaleString()} attendees` : null, s.location, dates].filter(Boolean).join(' · '),
    score: c.score,
    tier: s.tier,
    metrics: [
      { label: 'Carbon', value: mass(c.carbonKg), sub: ['CO₂e', per(c.carbonKg, 'kg')].filter(Boolean).join(' · '), color: 'var(--carbon)' },
      ...(c.waterLiters != null ? [{ label: 'Water', value: `${fmt(c.waterLiters)} L`, sub: per(c.waterLiters, 'L'), color: 'var(--water)' }] : []),
      ...(c.wasteKg != null ? [{ label: 'Waste', value: mass(c.wasteKg), sub: per(c.wasteKg, 'kg'), color: 'var(--waste)' }] : []),
    ],
    breakdown: [
      { label: 'Travel', share: s.breakdown.transport, color: 'var(--teal-500)' },
      { label: 'Catering', share: s.breakdown.fnb, color: 'var(--mustard-500)' },
      { label: 'Venue energy', share: s.breakdown.venue, color: 'var(--olive-500)' },
      { label: 'Materials', share: s.breakdown.materials, color: 'var(--teal-300)' },
    ],
    verifyUrl: `${window.location.host}/verify/${c.certificateNumber}`,
  };
}

type State = { kind: 'idle' } | { kind: 'loading' } | { kind: 'found'; cert: ApiCertificate } | { kind: 'missing' } | { kind: 'error' };

const Verify: React.FC = () => {
  const { number: raw } = useParams<{ number?: string }>();
  const navigate = useNavigate();
  const number = (raw || '').trim().toUpperCase();
  const [input, setInput] = useState(number);
  const [state, setState] = useState<State>({ kind: number ? 'loading' : 'idle' });

  useEffect(() => {
    setInput(number);
    if (!number) { setState({ kind: 'idle' }); return; }
    if (!NUMBER_RE.test(number)) { setState({ kind: 'missing' }); return; }
    let cancelled = false;
    setState({ kind: 'loading' });
    fetch(`${API_URL}/certificates/verify/${encodeURIComponent(number)}`)
      .then(async (r) => {
        if (cancelled) return;
        if (r.status === 404) return setState({ kind: 'missing' });
        if (!r.ok) return setState({ kind: 'error' });
        const body = await r.json();
        setState(body?.data?.certificate ? { kind: 'found', cert: body.data.certificate } : { kind: 'missing' });
      })
      .catch(() => { if (!cancelled) setState({ kind: 'error' }); });
    return () => { cancelled = true; };
  }, [number]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = input.trim().toUpperCase();
    if (v) navigate(`/verify/${encodeURIComponent(v)}`);
  };

  return (
    <SiteLayout>
      <PageHero
        kicker="Certificate verification"
        title={<>Check a certificate is <span className="s-serif" style={{ color: 'var(--teal-700)' }}>genuine.</span></>}
        lede="Enter the certificate number printed at the top right of an EcobServe Green Score Certificate."
      >
        <form className="s-verify-form" onSubmit={submit} role="search">
          <label htmlFor="cert-number" className="s-sr">Certificate number</label>
          <Search aria-hidden="true" />
          <input id="cert-number" value={input} onChange={(e) => setInput(e.target.value)} placeholder="ESC-202610-7F3A9C21" autoComplete="off" spellCheck={false} />
          <button type="submit" className="s-btn s-btn-ink s-btn-sm">Verify <ArrowRight aria-hidden="true" /></button>
        </form>
      </PageHero>

      <section className="s-section tight" style={{ paddingTop: 0 }} aria-live="polite">
        <div className="s-container">
          {state.kind === 'loading' && <p className="s-verify-status"><Loader2 className="s-spin" aria-hidden="true" />Checking {number}…</p>}

          {state.kind === 'found' && (
            <>
              <div className="s-verify-result ok">
                <ShieldCheck aria-hidden="true" />
                <div>
                  <b>Genuine certificate</b>
                  <p>Issued by EcobServe to {state.cert.snapshot.organizationName} on {longDate(state.cert.issuedDate)}. The figures below were recalculated by EcobServe from the event's saved inputs at the time of issue.</p>
                </div>
              </div>
              <div className="s-certdoc-stage"><CertificateView data={toView(state.cert)} /></div>
            </>
          )}

          {state.kind === 'missing' && (
            <div className="s-verify-result bad">
              <ShieldAlert aria-hidden="true" />
              <div>
                <b>No certificate found for {number || 'that number'}</b>
                <p>Check the number matches the certificate exactly (for example ESC-202610-7F3A9C21). If it still isn't found, the certificate was not issued by EcobServe. <Link to="/contact">Contact us</Link> if you think this is wrong.</p>
              </div>
            </div>
          )}

          {state.kind === 'error' && (
            <div className="s-verify-result bad">
              <ShieldAlert aria-hidden="true" />
              <div><b>We couldn't check this certificate right now</b><p>Please try again in a moment.</p></div>
            </div>
          )}
        </div>
      </section>
    </SiteLayout>
  );
};

export default Verify;
