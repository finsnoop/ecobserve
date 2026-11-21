import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getConsent, setConsent } from '@/lib/consent';

/** Asks for tracking consent before any fingerprinting or analytics runs. */
const ConsentBanner: React.FC = () => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(getConsent() === null);
  }, []);

  if (!open) return null;

  const choose = (c: 'necessary' | 'analytics') => {
    setConsent(c);
    setOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie preferences"
      style={{
        position: 'fixed', left: 16, right: 16, bottom: 16, zIndex: 1000, maxWidth: 720, margin: '0 auto',
        background: '#ffffff', color: '#1f2937', border: '1px solid #e5e7eb', borderRadius: 12,
        boxShadow: '0 10px 30px rgba(0,0,0,0.12)', padding: 16, fontSize: 14, lineHeight: 1.5,
      }}
    >
      <p style={{ margin: 0 }}>
        We use necessary cookies to keep you signed in. With your permission we also use device
        fingerprinting and product analytics to detect unusual sign-ins and improve EcobServe.{' '}
        <Link to="/cookies" style={{ textDecoration: 'underline' }}>Cookie policy</Link>
      </p>
      <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        <button
          onClick={() => choose('necessary')}
          style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #d1d5db', background: '#fff' }}
        >
          Necessary only
        </button>
        <button
          onClick={() => choose('analytics')}
          style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#047857', color: '#fff' }}
        >
          Accept analytics
        </button>
      </div>
    </div>
  );
};

export default ConsentBanner;
