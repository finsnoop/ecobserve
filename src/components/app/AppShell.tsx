import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutGrid, FolderOpen, Calculator, ClipboardList, Lightbulb, Sparkles, Coins, BarChart3, Award, Users, ShieldCheck,
  Code2, HelpCircle, CreditCard, Settings as SettingsIcon, LogOut, Menu, X, Lock, Plus, ChevronsUpDown,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { BrandMark } from '@/components/ecobserve/BrandLogo';
import Settings from '@/components/ecobserve/Settings';
import { TIER_LABEL, Tier } from '@/lib/journey';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge, Button } from './ui';
import './app.css';

/** A sidebar entry is either a workspace tool (a panel on `/`) or its own route. */
type NavItem = { id: string; label: string; icon: React.ElementType; section?: string; to?: string; tier?: Tier };

const NAV: { label?: string; items: NavItem[] }[] = [
  { items: [{ id: 'hero', label: 'Overview', icon: LayoutGrid, section: 'hero' }] },
  {
    label: 'Measure',
    items: [
      { id: 'myevents', label: 'Events', icon: FolderOpen, section: 'myevents', tier: 'planner' },
      { id: 'calculator', label: 'Quick estimate', icon: Calculator, section: 'calculator' },
      { id: 'preassessment', label: 'Plan assessment', icon: ClipboardList, section: 'preassessment', tier: 'planner' },
    ],
  },
  {
    label: 'Improve',
    items: [
      { id: 'alternatives', label: 'Recommendations', icon: Sparkles, section: 'alternatives', tier: 'planner' },
      { id: 'recommendations', label: 'Quick wins', icon: Lightbulb, section: 'recommendations' },
      { id: 'costsavings', label: 'Cost & savings', icon: Coins, section: 'costsavings', tier: 'planner' },
    ],
  },
  {
    label: 'Report',
    items: [
      { id: 'dashboard', label: 'Impact dashboard', icon: BarChart3, section: 'dashboard', tier: 'impact' },
      { id: 'score', label: 'Certificates', icon: Award, section: 'score', tier: 'planner' },
    ],
  },
  {
    label: 'Organisation',
    items: [
      { id: 'clients', label: 'Clients', icon: Users, to: '/clients', tier: 'planner' },
      { id: 'iso20121', label: 'ISO 20121', icon: ShieldCheck, to: '/iso20121', tier: 'impact' },
      { id: 'api', label: 'API & developers', icon: Code2, to: '/api-docs', tier: 'enterprise' },
    ],
  },
];

const initials = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';

interface AppShellProps {
  /** Sidebar entry to highlight (a section id such as "myevents", or a route id such as "clients"). */
  active: string;
  /** Topbar title. */
  title: string;
  /** Workspace tools on `/` switch panels in place; elsewhere they link to `/#section`. */
  onSection?: (section: string) => void;
  /** Topbar primary action ("New estimate"). */
  onNewEstimate?: () => void;
  children: React.ReactNode;
}

const AppShell: React.FC<AppShellProps> = ({ active, title, onSection, onNewEstimate, children }) => {
  const { user, organization, subscriptionTier, canAccessFeature, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const tier = subscriptionTier as Tier;
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || '';

  useEffect(() => { setOpen(false); }, [pathname, active]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const go = (item: NavItem) => {
    setOpen(false);
    if (item.to) { navigate(item.to); return; }
    if (onSection && pathname === '/') { onSection(item.section!); return; }
    navigate(item.section === 'hero' ? '/' : `/#${item.section}`);
  };
  const newEstimate = () => (onNewEstimate ? onNewEstimate() : navigate('/#calculator'));
  const signOut = async () => { await logout(); navigate('/'); };

  return (
    <div className="app">
      <aside className="app-sidebar" data-open={open} aria-label="Sidebar" id="app-sidebar">
        <div className="app-sidebar__brand">
          <Link to="/" className="app-brand" aria-label="EcobServe overview" data-tour="navbar-logo" onClick={() => onSection?.('hero')}>
            <BrandMark /><span><b>eco</b><i>b</i>serve</span>
          </Link>
          <Button variant="ghost" icon className="app-menu-btn" style={{ marginLeft: 'auto' }} aria-label="Close menu" onClick={() => setOpen(false)}><X /></Button>
        </div>
        <div className="app-sidebar__org">
          <div className="app-sidebar__org-mark" aria-hidden="true">{initials(organization?.name || 'E')}</div>
          <div style={{ minWidth: 0 }}>
            <div className="app-sidebar__org-name">{organization?.name || 'Your workspace'}</div>
            <div className="app-sidebar__org-plan">{TIER_LABEL[tier]} plan</div>
          </div>
        </div>
        <nav className="app-nav" aria-label="Workspace navigation">
          {NAV.map((group, gi) => (
            <div key={gi} className={group.label ? 'app-nav__group' : undefined}>
              {group.label && <div className="app-nav__label">{group.label}</div>}
              {group.items.map((item) => {
                const locked = item.tier ? !canAccessFeature(item.tier) : false;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="app-nav__item"
                    aria-current={active === item.id ? 'page' : undefined}
                    onClick={() => go(item)}
                    title={locked ? `Included in ${TIER_LABEL[item.tier!]} and above` : undefined}
                    data-tour={`nav-${item.id}`}
                  >
                    <Icon aria-hidden="true" />{item.label}
                    {locked && <Lock className="app-nav__lock" aria-label="Upgrade required" />}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="app-sidebar__foot">
          <Link to="/faq" className="app-nav__item" data-tour="faq"><HelpCircle aria-hidden="true" />Help & FAQ</Link>
          <Link to="/pricing" className="app-nav__item"><CreditCard aria-hidden="true" />Plan & billing</Link>
          <button type="button" className="app-nav__item" onClick={() => setShowSettings(true)}><SettingsIcon aria-hidden="true" />Settings</button>
        </div>
      </aside>
      {open && <div className="app-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="app-main">
        <header className="app-topbar">
          <Button variant="ghost" icon className="app-menu-btn" aria-label="Open menu" aria-controls="app-sidebar" aria-expanded={open} onClick={() => setOpen(true)}><Menu /></Button>
          <div className="app-topbar__title"><span className="hide-sm" style={{ whiteSpace: 'nowrap' }}>{organization?.name}</span><span aria-hidden="true" className="hide-sm">/</span><strong>{title}</strong></div>
          <div className="app-topbar__actions">
            <Badge tone={tier === 'explorer' ? 'outline' : 'accent'}>{TIER_LABEL[tier]}</Badge>
            {active !== 'hero' && <Button variant="primary" onClick={newEstimate} className="hide-xs"><Plus aria-hidden="true" />New estimate</Button>}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className="app-avatar" aria-label="Account menu">{initials(name)}</button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel>
                  <div style={{ fontWeight: 600 }}>{name}</div>
                  {user?.email && name !== user.email && <div style={{ fontWeight: 400, fontSize: 12, color: '#5f6b6b' }}>{user.email}</div>}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setShowSettings(true)}><SettingsIcon className="mr-2 h-4 w-4" />Settings</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => navigate('/pricing')}><CreditCard className="mr-2 h-4 w-4" />Plan & billing</DropdownMenuItem>
                {tier === 'enterprise' && <DropdownMenuItem onSelect={() => navigate('/enterprise/onboarding')}><ChevronsUpDown className="mr-2 h-4 w-4" />Enterprise onboarding</DropdownMenuItem>}
                <DropdownMenuItem onSelect={() => navigate('/feature-requests')}><HelpCircle className="mr-2 h-4 w-4" />Feedback & bugs</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={signOut}><LogOut className="mr-2 h-4 w-4" />Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="app-content" id="main">{children}</main>

        <footer className="app-footer">
          <span>© {new Date().getFullYear()} EcobServe</span>
          <Link to="/methodology">Methodology</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/contact">Contact</Link>
        </footer>
      </div>

      {showSettings && (
        <div className="eco-site">
          <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm" onClick={() => setShowSettings(false)} aria-hidden="true" />
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 pointer-events-none">
            <div className="pointer-events-auto"><Settings onClose={() => setShowSettings(false)} /></div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AppShell;
