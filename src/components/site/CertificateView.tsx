import React from 'react';
import { BrandMark } from '@/components/ecobserve/BrandLogo';

export interface CertificateViewData {
  number?: string;
  issued: string;
  organisation?: string;
  eventName: string;
  meta?: string;
  score: number;
  tier: string;
  metrics: { label: string; value: string; sub: string; color: string }[];
  breakdown: { label: string; share: number; color: string }[];
  verifyUrl?: string;
  /** Issued from measured data with methodology v2: the score is the data-quality score. */
  measured?: { factorSetVersion: string; uncertaintyPct: number };
}

/** On-screen certificate (same design as the PDF). */
export const CertificateView: React.FC<{ data: CertificateViewData; sample?: boolean }> = ({ data, sample }) => {
  const total = data.breakdown.reduce((s, b) => s + b.share, 0) || 1;
  const m = data.measured;
  const kind = m ? 'Measured footprint certificate' : 'Green Score Certificate';
  const scoreText = m ? `data quality ${data.score} out of 100` : `score ${data.score} out of 100, ${data.tier} tier`;
  return (
    <div className="s-certdoc" role="img" aria-label={`${sample ? 'Sample ' : ''}${kind} for ${data.eventName}: ${scoreText}.`}>
      <div className="s-certdoc-inner" aria-hidden="true">
        {sample && <span className="s-certdoc-watermark">Sample</span>}

        <header className="s-certdoc-top">
          <div className="s-certdoc-brand"><BrandMark /><span><b>eco</b><i>b</i>serve</span></div>
          <dl>
            {data.number && <div><dt>Certificate no.</dt><dd>{data.number}</dd></div>}
            <div><dt>Issued</dt><dd>{data.issued}</dd></div>
          </dl>
        </header>

        <div className="s-certdoc-main">
          <div>
            <p className="s-certdoc-kicker">{kind}</p>
            <h2 className="s-certdoc-title">{data.eventName}</h2>
            <p className="s-certdoc-award">
              Awarded{data.organisation ? <> to <b>{data.organisation}</b></> : null} for measuring, reducing and reporting the environmental impact of this event.
            </p>
            {data.meta && <p className="s-certdoc-meta">{data.meta}</p>}
          </div>
          <div className="s-certdoc-score">
            <div className="s-certdoc-ring" style={{ ['--p' as string]: data.score } as React.CSSProperties}>
              <strong>{data.score}</strong><span>/ 100</span>
            </div>
            <p>{m ? <b>Data quality</b> : <><b>{data.tier}</b> tier</>}</p>
          </div>
        </div>

        <div className="s-certdoc-metrics" style={{ gridTemplateColumns: `repeat(${Math.max(data.metrics.length, 1)}, 1fr)` }}>
          {data.metrics.map((m) => (
            <div key={m.label}><small><i style={{ background: m.color }} />{m.label}</small><strong>{m.value}</strong><em>{m.sub}</em></div>
          ))}
        </div>

        <div className="s-certdoc-breakdown">
          <div className="s-certdoc-stack">
            {data.breakdown.map((b) => <i key={b.label} style={{ width: `${(b.share / total) * 100}%`, background: b.color }} />)}
          </div>
          <ul>
            {data.breakdown.map((b) => <li key={b.label}><i style={{ background: b.color }} />{b.label} <b>{Math.round((b.share / total) * 100)}%</b></li>)}
          </ul>
        </div>

        <div className="s-certdoc-foot">
          <p>{m
            ? `Measured footprint calculated by EcobServe (methodology v2, emission factor set ${m.factorSetVersion}) from actual data supplied by the organiser. Uncertainty ±${Math.round(m.uncertaintyPct)}%. The score shows the share of the footprint based on primary data. Not a third-party verified audit.`
            : 'Quick estimate calculated by EcobServe from data supplied by the organiser, using EcobServe default assumptions. Issued under the retired quick-estimate method. A planning-grade estimate, not a third-party verified audit.'}</p>
          <div className="s-certdoc-verify">
            <span>{data.verifyUrl ? 'Verify this certificate' : 'Self-assessed'}</span>
            <b>{data.verifyUrl ?? 'Not registered for online verification'}</b>
          </div>
          <div className="s-certdoc-sign">
            <span className="s-certdoc-sigline" />
            <span>Issued by EcobServe</span>
          </div>
        </div>
      </div>
    </div>
  );
};
