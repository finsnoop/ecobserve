import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  ArrowRight, ChevronDown, Menu, X, BookOpen, HelpCircle, Mail, Users, Newspaper, Handshake, Award, Code2,
} from 'lucide-react';
import { BrandMark } from '@/components/ecobserve/BrandLogo';
import { useAuth } from '@/contexts/AuthContext';
import './site.css';

/* ------------------------------------------------------------------ */
export const Logo: React.FC<{ to?: string }> = ({ to = '/' }) => (
  <Link to={to} className="s-logo" aria-label="EcobServe home">
    <BrandMark />
    <span aria-hidden="true"><b>eco</b><i>b</i><span>serve</span></span>
  </Link>
);

const resources = [
  { to: '/about', icon: Users, title: 'About us', text: 'Our mission and the team behind it' },
  { to: '/faq', icon: HelpCircle, title: 'FAQ', text: 'Answers to common questions' },
  { to: '/blog', icon: BookOpen, title: 'Blog', text: 'Guides on lower-impact events' },
  { to: '/certifications', icon: Award, title: 'Certifications', text: 'Standards and compliance' },
  { to: '/partners', icon: Handshake, title: 'Partners', text: 'Work with EcobServe' },
  { to: '/press', icon: Newspaper, title: 'Press', text: 'News and media kit' },
  { to: '/api-docs', icon: Code2, title: 'API docs', text: 'Integrate with your stack' },
  { to: '/contact', icon: Mail, title: 'Contact', text: 'Talk to our team' },
];

const mainLinks = [
  { to: '/how-it-works', label: 'How it works' },
  { to: '/product', label: 'Product' },
  { to: '/solutions', label: 'Solutions' },
  { to: '/methodology', label: 'Methodology' },
  { to: '/pricing', label: 'Pricing' },
];

/* ------------------------------------------------------------------ */
export const SiteHeader: React.FC<{ onDark?: boolean }> = ({ onDark = false }) => {
  const { isAuthenticated } = useAuth();
  const { pathname, hash } = useLocation();
  const [solid, setSolid] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [resOpen, setResOpen] = useState(false);
  const resRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close menus and start each new page at the top (pages without SiteLayout rely on this).
  useEffect(() => {
    setMenuOpen(false);
    setResOpen(false);
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);

  useEffect(() => {
    if (!resOpen) return;
    const onDown = (e: MouseEvent) => { if (!resRef.current?.contains(e.target as Node)) setResOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setResOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [resOpen]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [menuOpen]);

  const isSolid = solid || menuOpen;

  return (
    <header className={`mk-site s-header ${onDark ? 'on-dark' : ''} ${isSolid ? 'is-solid' : ''}`}>
      <div className="s-container"><div className="s-header-row">
        <Logo />
        <nav className="s-nav" aria-label="Main">
          {mainLinks.map((l) => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => (isActive ? 'is-active' : '')}>{l.label}</NavLink>
          ))}
          <div className="s-menu-wrap" ref={resRef}>
            <button type="button" aria-expanded={resOpen} aria-haspopup="true" onClick={() => setResOpen((o) => !o)}>
              Resources <ChevronDown aria-hidden="true" />
            </button>
            {resOpen && (
              <div className="s-dropdown" role="menu">
                {resources.map(({ to, icon: Icon, title, text }) => (
                  <Link key={to} to={to} role="menuitem"><Icon aria-hidden="true" /><span><strong>{title}</strong><small>{text}</small></span></Link>
                ))}
              </div>
            )}
          </div>
        </nav>
        <div className="s-header-actions">
          {isAuthenticated ? (
            <Link to="/" className="s-btn s-btn-sm s-btn-ink">Open workspace <ArrowRight aria-hidden="true" /></Link>
          ) : (
            <>
              <Link to="/login" className="s-signin">Sign in</Link>
              <Link to="/register" className="s-btn s-btn-sm s-btn-ink">Start free <ArrowRight aria-hidden="true" /></Link>
            </>
          )}
          <button type="button" className="s-burger" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </div></div>
      {menuOpen && (
        <div className="s-mobile">
          {mainLinks.map((l) => <Link key={l.to} to={l.to}>{l.label}<ArrowRight size={18} aria-hidden="true" /></Link>)}
          <p className="s-mobile-label">Resources</p>
          {resources.map((r) => <Link key={r.to} to={r.to}>{r.title}<ArrowRight size={18} aria-hidden="true" /></Link>)}
          <div className="s-mobile-cta">
            {isAuthenticated ? (
              <Link to="/" className="s-btn s-btn-ink">Open workspace</Link>
            ) : (
              <>
                <Link to="/register" className="s-btn s-btn-ink">Start free</Link>
                <Link to="/login" className="s-btn s-btn-glass">Sign in</Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

/* ------------------------------------------------------------------ */
const footerCols = [
  { title: 'Product', links: [['/how-it-works', 'How it works'], ['/product', 'Overview'], ['/product#measure', 'Footprint calculator'], ['/product#reduce', 'Recommendations'], ['/product#report', 'Reporting'], ['/pricing', 'Pricing']] },
  { title: 'Solutions', links: [['/solutions#planners', 'Planners & agencies'], ['/solutions#corporate', 'Corporate teams'], ['/solutions#venues', 'Venues'], ['/solutions#associations', 'Associations']] },
  { title: 'Resources', links: [['/methodology', 'Methodology'], ['/faq', 'FAQ'], ['/blog', 'Blog'], ['/certifications', 'Certifications'], ['/api-docs', 'API docs']] },
  { title: 'Company', links: [['/about', 'About'], ['/careers', 'Careers'], ['/press', 'Press'], ['/partners', 'Partners'], ['/contact', 'Contact']] },
];

export const SiteFooter: React.FC = () => (
  <footer className="mk-site s-footer">
    <div className="s-container">
      <div className="s-footer-top">
        <div className="s-footer-brand">
          <Logo />
          <p>Measure, reduce and report the environmental impact of your events, with numbers you can stand behind.</p>
          <Link to="/register" className="s-btn s-btn-ink">Measure your first event <ArrowRight aria-hidden="true" /></Link>
        </div>
        <div className="s-footer-cols">
          {footerCols.map((c) => (
            <div key={c.title}>
              <h4>{c.title}</h4>
              <ul>{c.links.map(([to, label]) => <li key={to + label}><Link to={to}>{label}</Link></li>)}</ul>
            </div>
          ))}
        </div>
      </div>
      <div className="s-footer-bottom">
        <span>© {new Date().getFullYear()} EcobServe · Cape Town, South Africa · info@ecobserve.com</span>
        <nav aria-label="Legal">
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/cookies">Cookies</Link>
        </nav>
      </div>
      <div className="s-wordmark" aria-hidden="true">eco<i>b</i>serve</div>
    </div>
  </footer>
);

/* ------------------------------------------------------------------ */
/** Page shell for the public site: header, footer, scroll restoration and reveal-on-scroll. */
export const SiteLayout: React.FC<{ children: React.ReactNode; onDark?: boolean }> = ({ children, onDark }) => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) { requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth' })); return; }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('.mk-site [data-reveal]'));
    if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('is-in')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);

  return (
    <div className="mk-site">
      <div className="s-bg" aria-hidden="true"><i /><i /><i /><i /></div>
      <SiteHeader onDark={onDark} />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
};

/* ------------------------------------------------------------------ */
export const PageHero: React.FC<{ kicker: string; title: React.ReactNode; lede?: React.ReactNode; dark?: boolean; children?: React.ReactNode }> = ({ kicker, title, lede, dark, children }) => (
  <section className={`s-page-hero ${dark ? 'is-dark' : ''}`}>
    <div className="s-container">
      <span className="s-kicker">{kicker}</span>
      <h1 className="s-h1" style={{ marginTop: 22, maxWidth: 980 }}>{title}</h1>
      {lede && <p className="s-lede">{lede}</p>}
      {children}
    </div>
  </section>
);

export const CtaSection: React.FC<{ title?: React.ReactNode; text?: string }> = ({
  title = <>Your next event could be your <span className="s-serif s-grad">lightest yet.</span></>,
  text = 'Measure your first event free. No credit card, no consultants, no spreadsheets.',
}) => (
  <section className="s-section">
    <div className="s-container">
      <div className="s-cta" data-reveal>
        <span className="s-kicker">Get started</span>
        <h2 className="s-h2" style={{ marginTop: 20 }}>{title}</h2>
        <p className="s-lede">{text}</p>
        <div className="s-cta-actions">
          <Link to="/register" className="s-btn s-btn-ink">Start free <ArrowRight aria-hidden="true" /></Link>
          <Link to="/contact" className="s-btn s-btn-glass">Talk to sales</Link>
        </div>
      </div>
    </div>
  </section>
);
