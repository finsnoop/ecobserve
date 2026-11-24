import React from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from '@/components/ecobserve/BrandLogo';
import './auth.css';

interface AuthLayoutProps {
  title: string;
  subtitle?: React.ReactNode;
  /** Top-right link, e.g. "Create an account" on the sign-in page. */
  aside?: { prompt: string; label: string; to: string };
  children: React.ReactNode;
  /** Shown under the card. */
  footnote?: React.ReactNode;
}

/** Centred sign-in / sign-up layout, in the marketing site's palette. */
const AuthLayout: React.FC<AuthLayoutProps> = ({ title, subtitle, aside, children, footnote }) => (
  <div className="auth">
    <header className="auth-top">
      <Link to="/" className="auth-brand" aria-label="EcobServe home">
        <BrandMark /><span><b>eco</b><i>b</i>serve</span>
      </Link>
      {aside && <p className="auth-aside">{aside.prompt} <Link to={aside.to}>{aside.label}</Link></p>}
    </header>

    <main className="auth-main">
      <div className="auth-card">
        <h1 className="auth-title" id="auth-heading" tabIndex={-1}>{title}</h1>
        {subtitle && <p className="auth-subtitle">{subtitle}</p>}
        {children}
      </div>
      {footnote && <div className="auth-footnote">{footnote}</div>}
    </main>

    <footer className="auth-foot">
      <span>© {new Date().getFullYear()} EcobServe</span>
      <Link to="/privacy">Privacy</Link>
      <Link to="/terms">Terms</Link>
      <Link to="/contact">Help</Link>
    </footer>
  </div>
);

export default AuthLayout;
