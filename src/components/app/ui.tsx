import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export const Button = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md'; icon?: boolean }>(
  ({ variant = 'secondary', size = 'md', icon, className, type = 'button', ...rest }, ref) => (
    <button ref={ref} type={type} className={cx('app-btn', `app-btn--${variant}`, size === 'sm' && 'app-btn--sm', icon && 'app-btn--icon', className)} {...rest} />
  ),
);
Button.displayName = 'Button';

export const ButtonLink: React.FC<{ to: string; variant?: Variant; size?: 'sm' | 'md'; className?: string; children: React.ReactNode }> = ({ to, variant = 'secondary', size = 'md', className, children }) => (
  <Link to={to} className={cx('app-btn', `app-btn--${variant}`, size === 'sm' && 'app-btn--sm', className)}>{children}</Link>
);

export const PageHeader: React.FC<{ title: React.ReactNode; description?: React.ReactNode; crumbs?: { label: string; to?: string }[]; actions?: React.ReactNode }> = ({ title, description, crumbs, actions }) => (
  <header className="app-page-header">
    <div>
      {crumbs && crumbs.length > 0 && (
        <nav className="app-page-header__eyebrow" aria-label="Breadcrumb">
          {crumbs.map((c, i) => (
            <React.Fragment key={c.label}>
              {i > 0 && <ChevronRight size={12} aria-hidden="true" />}
              {c.to ? <Link to={c.to}>{c.label}</Link> : <span>{c.label}</span>}
            </React.Fragment>
          ))}
        </nav>
      )}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    {actions && <div className="app-page-header__actions">{actions}</div>}
  </header>
);

export const Card: React.FC<{ title?: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; flush?: boolean; className?: string; id?: string; children?: React.ReactNode }> = ({ title, description, actions, flush, className, id, children }) => (
  <section className={cx('app-card', className)} id={id}>
    {(title || actions) && (
      <div className="app-card__head">
        <div>
          {title && <h2>{title}</h2>}
          {description && <p>{description}</p>}
        </div>
        {actions}
      </div>
    )}
    <div className={cx('app-card__body', flush && 'app-card__body--flush')}>{children}</div>
  </section>
);

export const Stat: React.FC<{ label: string; value: React.ReactNode; unit?: string; hint?: React.ReactNode; icon?: React.ElementType }> = ({ label, value, unit, hint, icon: Icon }) => (
  <div className="app-card app-stat">
    <div className="app-stat__label">{Icon && <Icon aria-hidden="true" />}{label}</div>
    <div className="app-stat__value">{value}{unit && <small>{unit}</small>}</div>
    {hint && <div className="app-stat__hint">{hint}</div>}
  </div>
);

export const Badge: React.FC<{ tone?: 'neutral' | 'accent' | 'olive' | 'amber' | 'red' | 'outline'; children: React.ReactNode; title?: string }> = ({ tone = 'neutral', children, title }) => (
  <span className={cx('app-badge', tone !== 'neutral' && `app-badge--${tone}`)} title={title}>{children}</span>
);

export const EmptyState: React.FC<{ icon?: React.ElementType; title: string; children?: React.ReactNode; action?: React.ReactNode }> = ({ icon: Icon, title, children, action }) => (
  <div className="app-empty">
    {Icon && <div className="app-empty__icon"><Icon size={20} aria-hidden="true" /></div>}
    <h3>{title}</h3>
    {children && <p>{children}</p>}
    {action && <div style={{ marginTop: 8 }}>{action}</div>}
  </div>
);

export const Field: React.FC<{ label: string; hint?: React.ReactNode; className?: string; children: React.ReactNode }> = ({ label, hint, className, children }) => (
  <label className={cx('app-field', className)}>
    <span>{label}</span>
    {children}
    {hint && <small>{hint}</small>}
  </label>
);

export const Tabs: React.FC<{ tabs: { id: string; label: string; badge?: React.ReactNode }[]; value: string; onChange: (id: string) => void; label: string }> = ({ tabs, value, onChange, label }) => (
  <div className="app-tabs" role="tablist" aria-label={label}>
    {tabs.map((t) => (
      <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={value === t.id} aria-controls={`panel-${t.id}`} className="app-tab" onClick={() => onChange(t.id)}>
        {t.label}{t.badge}
      </button>
    ))}
  </div>
);

export const Notice: React.FC<{ tone?: 'info' | 'amber'; icon?: React.ElementType; children: React.ReactNode }> = ({ tone = 'info', icon: Icon, children }) => (
  <div className={cx('app-notice', tone === 'amber' && 'app-notice--amber')} role={tone === 'amber' ? 'status' : undefined}>
    {Icon && <Icon aria-hidden="true" />}<div>{children}</div>
  </div>
);
