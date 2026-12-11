import { Activity, Fingerprint, ScanLine } from 'lucide-react';

/** Decorative view of the original Earth visual, with no simulated client metrics. */
export default function ImpactScene({ className = '' }: { className?: string }) {
  return (
    <div className={`impact-scene ${className}`} aria-hidden="true">
      <div className="impact-orbit impact-orbit-one" />
      <div className="impact-orbit impact-orbit-two" />
      <div className="impact-orbit impact-orbit-three" />
      <div className="impact-axis impact-axis-x" /><div className="impact-axis impact-axis-y" />
      <div className="impact-planet"><img src="/images/original-earth-visual.png" alt="" /></div>
      <div className="impact-coordinate impact-coordinate-top"><ScanLine size={13} /> A clearer picture</div>
      <div className="impact-coordinate impact-coordinate-bottom"><Fingerprint size={13} /> Every event leaves a footprint</div>
      <div className="impact-signal"><Activity size={16} /><span>See the impact.<br /><strong>Shape what comes next.</strong></span></div>
      <span className="impact-orbit-point" />
    </div>
  );
}
