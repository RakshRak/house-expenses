import GH from './github.js';
import Recurring from './recurring.js';

// In-memory data + sync to GitHub, with a localStorage cache so the app opens offline.
const Store = (() => {
  const CFG_KEY = 'hx.cfg';
  const CACHE_KEY = 'hx.cache';

  const DEFAULTS = {
    version: 1,
    currency: 'INR',
    categories: ['Cement', 'Steel', 'Sand', 'Aggregate / Jelly', 'Bricks / Blocks', 'Labour', 'Contractor',
      'Electrical', 'Plumbing', 'Tiles / Flooring', 'Paint', 'Wood / Doors / Windows', 'Hardware',
      'Water / Borewell', 'Transport', 'Machinery / Rent', 'Architect / Engineer', 'Permits / Fees', 'Other'],
    units: ['bags', 'kg', 'tonne', 'cft', 'load', 'nos', 'sqft', 'rft', 'litre', 'day', 'lumpsum'],
    stages: ['Planning / Approvals', 'Site Prep / Excavation', 'Foundation', 'Plinth', 'Structure / Columns',
      'Slab / Roof', 'Brickwork', 'Plastering', 'Electrical & Plumbing', 'Flooring', 'Doors & Windows',
      'Painting', 'Finishing', 'Other'],
    paymentMethods: ['UPI', 'Cash', 'Credit Card', 'Debit Card', 'Bank Transfer', 'Cheque'],
    vendors: [],
    expenses: [],
    recurring: [],
    deletedIds: [],
    listsUpdatedAt: 0,
  };
  const LIST_KEYS = ['categories', 'units', 'stages', 'paymentMethods', 'vendors'];

  let cfg = null;
  let data = null;
  let sha = null;
  let dirty = false;
  let version = 0;
  let saving = false;
  let lastErrorWasAuth = false;
  let pending = false;
  let timer = null;
  // Subscribers (React) are told about every data or sync-status change.
  const listeners = new Set();
  let rev = 0;
  let status = 'idle';
  let statusError = null;
  const emit = () => { rev++; listeners.forEach(l => l()); };
  const statusCb = (s, e) => { status = s; statusError = e || null; emit(); };

  const clone = o => JSON.parse(JSON.stringify(o));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  function normalize(d) {
    const out = { ...clone(DEFAULTS), ...(d || {}) };
    for (const k of [...LIST_KEYS, 'expenses', 'recurring', 'deletedIds']) if (!Array.isArray(out[k])) out[k] = [];
    return out;
  }

  // Combine two copies of the data: newest version of each record wins, deletions always win.
  function merge(local, remote) {
    const deletedIds = [...new Set([...remote.deletedIds, ...local.deletedIds])];
    const del = new Set(deletedIds);
    const byId = (a, b) => {
      const m = new Map();
      for (const x of [...a, ...b]) {
        if (del.has(x.id)) continue;
        const cur = m.get(x.id);
        if (!cur || (x.updatedAt || 0) >= (cur.updatedAt || 0)) m.set(x.id, x);
      }
      return [...m.values()];
    };
    const lists = (local.listsUpdatedAt || 0) >= (remote.listsUpdatedAt || 0) ? local : remote;
    const out = { ...remote, expenses: byId(remote.expenses, local.expenses), recurring: byId(remote.recurring, local.recurring), deletedIds };
    for (const k of LIST_KEYS) out[k] = lists[k];
    out.listsUpdatedAt = lists.listsUpdatedAt || 0;
    return out;
  }

  function persistCache() {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ data, sha, dirty, repo: `${cfg.owner}/${cfg.repo}` }));
  }

  function getConfig() {
    try { return JSON.parse(localStorage.getItem(CFG_KEY)); } catch { return null; }
  }

  // Loads data from GitHub (or the cache if offline). Returns { offline }.
  async function open(newCfg) {
    cfg = newCfg;
    let cache = null;
    try { cache = JSON.parse(localStorage.getItem(CACHE_KEY)); } catch {}
    if (cache && cache.repo !== `${cfg.owner}/${cfg.repo}`) cache = null;

    let remote;
    try {
      remote = await GH.load(cfg);
    } catch (e) {
      if (e.status === 401 || e.status === 403 || e.status === 404 || !cache) throw e;
      data = normalize(cache.data); sha = cache.sha; dirty = cache.dirty;
      localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
      statusCb('offline');
      return { offline: true };
    }

    localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
    if (!remote.data) {
      data = normalize(null); sha = null; dirty = true;
    } else {
      sha = remote.sha;
      data = normalize(remote.data);
      if (cache && cache.dirty) { data = merge(normalize(cache.data), data); dirty = true; }
    }
    if (Recurring.generate(data)) dirty = true;
    persistCache();
    if (dirty) flush(); else statusCb('saved');
    return { offline: false };
  }

  function changed() {
    version++;
    dirty = true;
    persistCache();
    emit();
    clearTimeout(timer);
    timer = setTimeout(flush, 400);
  }

  async function flush() {
    if (!dirty || !cfg) return;
    if (saving) { pending = true; return; }
    saving = true;
    lastErrorWasAuth = false;
    statusCb('saving');
    try {
      for (let attempt = 0; ; attempt++) {
        const v = version;
        try {
          sha = await GH.save(cfg, data, sha, 'Update expenses');
          if (v === version) dirty = false;
          break;
        } catch (e) {
          if (!e.conflict || attempt >= 3) throw e;
          const remote = await GH.load(cfg);
          data = merge(data, normalize(remote.data));
          sha = remote.sha;
        }
      }
      persistCache();
      statusCb(dirty ? 'saving' : 'saved');
    } catch (e) {
      console.error(e);
      lastErrorWasAuth = [401, 403, 404].includes(e.status);
      persistCache();
      statusCb(navigator.onLine ? 'error' : 'offline', e);
    } finally {
      saving = false;
      // Retry after network blips, but not on auth/permission errors: retrying those just spams GitHub.
      if (pending || dirty) { pending = false; if (dirty && navigator.onLine && !lastErrorWasAuth) setTimeout(flush, 1500); }
    }
  }

  window.addEventListener('online', () => flush());

  function upsert(listName, item) {
    item.updatedAt = Date.now();
    const list = data[listName];
    const i = list.findIndex(x => x.id === item.id);
    if (i >= 0) list[i] = item; else list.push(item);
    changed();
  }

  function remove(listName, id) {
    data[listName] = data[listName].filter(x => x.id !== id);
    if (!data.deletedIds.includes(id)) data.deletedIds.push(id);
    changed();
  }

  return {
    DEFAULTS,
    uid,
    getConfig,
    open,
    get data() { return data; },
    get isDirty() { return dirty; },
    get status() { return status; },
    get statusError() { return statusError; },
    getRev: () => rev,
    subscribe(l) { listeners.add(l); return () => listeners.delete(l); },
    upsertExpense: e => upsert('expenses', e),
    deleteExpense: id => remove('expenses', id),
    upsertRecurring(t) { upsert('recurring', t); if (Recurring.generate(data)) changed(); },
    deleteRecurring: id => remove('recurring', id),
    setList(key, values) { data[key] = values; data.listsUpdatedAt = Date.now(); changed(); },
    replaceAll(newData) {
      const n = normalize(newData);
      const now = Date.now();
      n.expenses.forEach(e => (e.updatedAt = now));
      n.recurring.forEach(r => (r.updatedAt = now));
      n.listsUpdatedAt = now;
      n.deletedIds = [...new Set([...n.deletedIds, ...data.deletedIds,...data.expenses.map(e => e.id), ...data.recurring.map(r => r.id)]
        .filter(id => !n.expenses.some(e => e.id === id) && !n.recurring.some(r => r.id === id)))];
      data = n;
      changed();
    },
    syncNow: flush,
    lock() {
      localStorage.removeItem(CFG_KEY);
      localStorage.removeItem(CACHE_KEY);
      cfg = null; data = null; sha = null; dirty = false;
      emit();
    },
  };
})();

export default Store;
