import { Store as StoreIcon, Repeat, Settings, ChevronRight } from 'lucide-react';
import { useApp } from './ui.jsx';

const ITEMS = [
  ['vendors', StoreIcon, 'Vendors', 'What you have paid each supplier'],
  ['recurring', Repeat, 'Recurring', 'Watchman, rent, EMI: added monthly'],
  ['settings', Settings, 'Settings', 'Categories, stages, backup, lock'],
];

export default function More() {
  const { navigate } = useApp();
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return (
    <>
      <div className="card flush menu">
        {ITEMS.map(([key, Icon, title, sub]) => (
          <button key={key} onClick={() => navigate(key)}>
            <span className="cat-icon"><Icon size={18} strokeWidth={1.6} /></span>
            <div><b>{title}</b><small>{sub}</small></div>
            <ChevronRight size={18} />
          </button>
        ))}
      </div>
      {!standalone && (
        <p className="muted small center">
          {/iphone|ipad/i.test(navigator.userAgent)
            ? 'Tip: tap Share → “Add to Home Screen” to use this like an app.'
            : 'Tip: use your browser menu → “Install app” to use this like an app.'}
        </p>
      )}
    </>
  );
}
