import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { House, ListOrdered, ChartPie, Store as StoreIcon, Repeat, Settings as SettingsIcon, Plus, Menu, Check, CloudOff, RefreshCw, CircleAlert } from 'lucide-react';
import Store from './lib/store.js';
import { fmt } from './lib/format.js';
import { AppContext, ThemeSwitch } from './components/ui.jsx';
import Unlock from './components/Unlock.jsx';
import Home from './components/Home.jsx';
import AddExpense from './components/AddExpense.jsx';
import Expenses from './components/Expenses.jsx';
import Vendors from './components/Vendors.jsx';
import Recurring from './components/Recurring.jsx';
import Settings from './components/Settings.jsx';
import More from './components/More.jsx';

// Charts are the heaviest dependency, so load them only when Insights is opened.
const Summary = lazy(() => import('./components/Summary.jsx'));

const PAGES = {
  home: { title: 'Overview', icon: House, Component: Home },
  list: { title: 'Expenses', icon: ListOrdered, Component: Expenses },
  add: { title: 'New expense', icon: Plus, Component: AddExpense },
  summary: { title: 'Insights', icon: ChartPie, Component: Summary },
  vendors: { title: 'Vendors', icon: StoreIcon, Component: Vendors },
  recurring: { title: 'Recurring', icon: Repeat, Component: Recurring },
  settings: { title: 'Settings', icon: SettingsIcon, Component: Settings },
  more: { title: 'More', icon: Menu, Component: More },
};
const SIDEBAR = ['home', 'list', 'summary', 'vendors', 'recurring', 'settings'];
const BOTTOM = ['home', 'list', 'add', 'summary', 'more'];
const UNDER_MORE = ['vendors', 'recurring', 'settings'];

const pageFromHash = () => {
  const [page, id] = location.hash.slice(1).split('/');
  return { page: PAGES[page] ? page : 'home', id: id ? decodeURIComponent(id) : null };
};

export default function App() {
  useSyncExternalStore(Store.subscribe, Store.getRev);
  const [phase, setPhase] = useState(() => (Store.getConfig() ? 'loading' : 'locked'));
  const [unlockError, setUnlockError] = useState('');
  const [route, setRoute] = useState(pageFromHash);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef();

  const open = useCallback(async cfg => {
    setUnlockError('');
    try {
      await Store.open(cfg);
      setPhase('ready');
    } catch (e) {
      console.error(e);
      setUnlockError(e.status === 401 ? 'That token is invalid or has expired.'
        : e.status === 403 || e.status === 404 ? `Can't open ${cfg.owner}/${cfg.repo}. Make sure the token has access to that repo with Contents: Read and write.`
        : `Couldn't load your data (${e.message}).`);
      setPhase('locked');
    }
  }, []);

  useEffect(() => {
    const cfg = Store.getConfig();
    if (cfg) open(cfg);
  }, [open]);

  // Laptop shortcuts: N = new expense, / = search expenses.
  useEffect(() => {
    const onKey = e => {
      if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); location.hash = 'add'; }
      if (e.key === '/') {
        e.preventDefault();
        location.hash = 'list';
        setTimeout(() => document.querySelector('.search input')?.focus(), 50);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onHash = () => { setRoute(pageFromHash()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const showToast = useCallback((message, action) => {
    clearTimeout(toastTimer.current);
    setToast({ message, action, key: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), action ? 5000 : 2400);
  }, []);

  const ctx = useMemo(() => ({
    navigate: (page, id) => { location.hash = id ? `${page}/${encodeURIComponent(id)}` : page; },
    toast: showToast,
    deleteExpense: id => {
      const x = Store.data.expenses.find(e => e.id === id);
      if (!x) return;
      Store.deleteExpense(id);
      // Restore under a new id: the old one is tombstoned so other devices drop it too.
      showToast(`Deleted ${fmt(x.amount)}`, { label: 'Undo', run: () => Store.upsertExpense({ ...x, id: Store.uid() }) });
    },
    lock: () => { Store.lock(); history.replaceState(null, '', location.pathname); setPhase('locked'); },
  }), [showToast]);

  if (phase === 'loading') {
    return <div className="splash"><div className="spinner" /><p>Opening your ledger…</p></div>;
  }
  if (phase === 'locked' || !Store.data) {
    return <Unlock error={unlockError} onUnlock={cfg => { setPhase('loading'); open(cfg); }} />;
  }

  const { page, id } = route;
  const { title, Component } = PAGES[page];
  const navActive = UNDER_MORE.includes(page) ? 'more' : page;

  return (
    <AppContext.Provider value={ctx}>
      <div className="shell">
        <aside className="sidebar">
          <div className="brand">
            <img src="icon.svg" alt="" width="34" height="34" />
            <div><div className="brand-name">House Ledger</div><div className="brand-sub">Construction expenses</div></div>
          </div>
          <button className="btn primary block" onClick={() => ctx.navigate('add')}><Plus size={18} /> New expense <span className="kbd">N</span></button>
          <nav className="side-nav">
            {SIDEBAR.map(key => {
              const { title: t, icon: Icon } = PAGES[key];
              return (
                <button key={key} className={page === key ? 'active' : ''} onClick={() => ctx.navigate(key)}>
                  <Icon size={18} strokeWidth={1.7} /> {t}
                </button>
              );
            })}
          </nav>
          <div className="side-foot"><SyncBadge /><ThemeSwitch /></div>
        </aside>

        <div className="main-col">
          <header className="topbar">
            <h1>{page === 'add' && id ? 'Edit expense' : title}</h1>
            <SyncBadge compact />
          </header>
          <main className={`page page-${page}`}>
            <Suspense fallback={<div className="splash small-splash"><div className="spinner" /></div>}>
              <Component key={page === 'add' ? id || 'new' : page} id={id} />
            </Suspense>
          </main>
        </div>

        <nav className="bottom-nav">
          {BOTTOM.map(key => {
            const { title: t, icon: Icon } = PAGES[key];
            if (key === 'add') {
              return <button key={key} className="fab" aria-label="New expense" onClick={() => ctx.navigate('add')}><Plus size={26} strokeWidth={2} /></button>;
            }
            return (
              <button key={key} className={navActive === key ? 'active' : ''} onClick={() => ctx.navigate(key)}>
                <Icon size={21} strokeWidth={1.7} /><span>{key === 'home' ? 'Home' : key === 'summary' ? 'Insights' : t}</span>
              </button>
            );
          })}
        </nav>

        {toast && (
          <div className="toast" key={toast.key} role="status">
            <span>{toast.message}</span>
            {toast.action && <button onClick={() => { setToast(null); toast.action.run(); }}>{toast.action.label}</button>}
          </div>
        )}
      </div>
    </AppContext.Provider>
  );
}

function SyncBadge({ compact }) {
  const s = Store.status;
  const err = Store.statusError;
  const map = {
    saved: [Check, 'Synced', ''],
    saving: [RefreshCw, 'Saving…', 'spin'],
    offline: [CloudOff, 'Offline', 'warn'],
    error: [CircleAlert, 'Not synced', 'warn'],
  };
  const [Icon, label, tone] = map[s] || map.saving;
  const title = s === 'offline' ? 'Saved on this device. Will sync when you are back online.'
    : s === 'error' ? ([401, 403, 404].includes(err?.status)
      ? 'GitHub refused access. Lock in Settings and unlock with a token that can access the data repo.'
      : `${err?.message || 'Sync failed'}. Tap to retry.`) : 'All changes saved to your private GitHub repo';
  return (
    <button className={`sync ${tone} ${compact ? 'compact' : ''}`} title={title} onClick={() => Store.syncNow()}>
      <Icon size={14} className={tone === 'spin' ? 'spinning' : ''} /> {label}
    </button>
  );
}
