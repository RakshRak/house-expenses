import { createContext, useContext, useState } from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';
import { applyTheme, getTheme } from '../lib/theme.js';
import { iconFor } from '../lib/icons.js';

// App-wide actions (navigate, toast, edit) without prop-drilling.
export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

export function CategoryIcon({ category, size = 'md' }) {
  const Icon = iconFor(category);
  return <span className={`cat-icon ${size}`}><Icon size={size === 'lg' ? 22 : 18} strokeWidth={1.6} /></span>;
}

export function ThemeSwitch() {
  const [theme, setTheme] = useState(getTheme);
  const choose = t => { applyTheme(t); setTheme(t); };
  return (
    <div className="theme-switch" role="radiogroup" aria-label="Theme">
      {[['light', Sun, 'Light'], ['dark', Moon, 'Dark'], ['system', Monitor, 'Match device']].map(([t, Icon, label]) => (
        <button key={t} role="radio" aria-checked={theme === t} title={label} className={theme === t ? 'active' : ''} onClick={() => choose(t)}>
          <Icon size={15} />
        </button>
      ))}
    </div>
  );
}

export function Card({ title, action, className = '', children }) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <header className="card-head">
          {title && <h3>{title}</h3>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub, tone }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className={`stat-sub ${tone || ''}`}>{sub}</div>}
    </div>
  );
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="empty">
      {Icon && <span className="empty-icon"><Icon size={26} strokeWidth={1.4} /></span>}
      <p className="empty-title">{title}</p>
      {children}
    </div>
  );
}

export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`field ${className}`}>
      <span className="field-label">{label}{hint && <em> {hint}</em>}</span>
      {children}
    </label>
  );
}

export function Select({ value, onChange, options, blank, ...rest }) {
  const opts = value && !options.includes(value) ? [...options, value] : options;
  return (
    <select value={value || ''} onChange={e => onChange(e.target.value)} {...rest}>
      {blank != null && <option value="">{blank}</option>}
      {opts.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}
