import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, CircleDot, ScanLine, ShieldCheck, Waves } from 'lucide-react';
import BrandLogo from '@/components/ecobserve/BrandLogo';
import ImpactScene from './ImpactScene';

export default function AuthExperience({ mode, children }: { mode: 'login' | 'register'; children: ReactNode }) {
  const isLogin = mode === 'login';
  return (
    <main className="eco-entry">
      <section className="eco-entry-world" aria-label="Your journey with Ecobserve">
        <img className="eco-entry-landscape" src="/images/original-earth-festival.jpg" alt="" />
        <Link to="/" className="eco-entry-brand" aria-label="Ecobserve home"><BrandLogo showMark size="lg" variant="white" /></Link>
        <div className="eco-entry-story">
          <div className="experience-kicker"><span /> SUSTAINABILITY, IN SIGHT</div>
          <h2>Exceptional events.<br /><em>Intelligent impact.</em></h2>
          <p>Bring your event into focus. Understand its footprint. Make your next decision count.</p>
        </div>
        <ImpactScene />
        <div className="eco-entry-path" aria-label="Your event journey">
          <div><ScanLine /><span>01 / Measure</span></div><i /><div><Waves /><span>02 / Improve</span></div><i /><div><CircleDot /><span>03 / Report</span></div>
        </div>
        <div className="eco-entry-world-footer"><span>CONSIDERED EVENTS. LASTING IMPACT.</span><span>EC / 01</span></div>
      </section>
      <section className="eco-entry-form-side">
        <header className="eco-entry-topline"><Link to="/"><ArrowLeft size={15} /> Back to Ecobserve</Link><Link to={isLogin ? '/register' : '/login'}>{isLogin ? 'Start your journey' : 'Sign in'}<ArrowUpRight size={15} /></Link></header>
        <div className="eco-entry-mobile-brand"><BrandLogo size="lg" variant="white" showMark /><div className="eco-entry-mobile-path"><span>01 Measure</span><i /><span>02 Improve</span><i /><span>03 Report</span></div></div>
        <div className="eco-entry-form-content">{children}</div>
        <footer className="eco-entry-assurance"><ShieldCheck size={16} /><span>Your account. Your events. A more considered future.</span></footer>
      </section>
    </main>
  );
}
