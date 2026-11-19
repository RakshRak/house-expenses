// UI wiring for the house expense tracker.
(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  const num = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
  const fmt = n => inr.format(n || 0);
  const fmt0 = n => inr0.format(n || 0);
  // ₹12.4 L / ₹1.05 Cr for headline numbers.
  const fmtShort = n => {
    const a = Math.abs(n || 0);
    if (a >= 1e7) return `₹${num.format(+(n / 1e7).toFixed(2))} Cr`;
    if (a >= 1e5) return `₹${num.format(+(n / 1e5).toFixed(2))} L`;
    return fmt0(n);
  };
  const pad = n => String(n).padStart(2, '0');
  const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayStr = () => isoDate(new Date());
  const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return isoDate(d); };
  const monthKey = (offset = 0) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + offset); return isoDate(d).slice(0, 7); };
  const monthLabel = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }); };
  const monthShort = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }); };
  const dateLabel = d => {
    if (d === todayStr()) return 'Today';
    if (d === daysAgo(1)) return 'Yesterday';
    return new Date(d + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };
  const toNum = v => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
  const round2 = n => Math.round(n * 100) / 100;
  const sum = arr => arr.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const D = () => Store.data;
  const wideScreen = matchMedia('(min-width: 900px) and (hover: hover)');

  const ICONS = [
    [/cement/i, '🏗️'], [/steel|tmt|rod/i, '🔩'], [/sand/i, '⏳'], [/aggregate|jelly|stone|gravel/i, '🪨'],
    [/brick|block/i, '🧱'], [/labou?r|mason|worker/i, '👷'], [/contract/i, '🦺'], [/electric/i, '💡'],
    [/plumb|pipe|sanitary/i, '🚰'], [/tile|floor|granite|marble/i, '🔲'], [/paint/i, '🎨'],
    [/wood|door|window|carpent/i, '🚪'], [/hardware|tool/i, '🔧'], [/water|borewell/i, '💧'],
    [/transport|lorry|truck/i, '🚚'], [/machin|jcb|rent/i, '🚜'], [/architect|engineer|design/i, '📐'],
    [/permit|fee|approval|tax/i, '📄'], [/loan|emi|bank/i, '🏦'], [/glass/i, '🪟'], [/kitchen/i, '🍳'],
  ];
  const iconFor = c => (ICONS.find(([re]) => re.test(c || '')) || [, '📦'])[1];

  let toastUndo = null;
  function toast(msg, action, onAction) {
    const t = $('#toast');
    $('#toast-msg').textContent = msg;
    const btn = $('#toast-action');
    btn.hidden = !action;
    btn.textContent = action || '';
    toastUndo = onAction || null;
    t.classList.remove('hidden');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.add('hidden'), action ? 5000 : 2200);
  }
  $('#toast-action').addEventListener('click', () => {
    $('#toast').classList.add('hidden');
    if (toastUndo) toastUndo();
  });

  // ---------- Boot / unlock ----------
  async function boot() {
    const cfg = Store.getConfig();
    if (cfg) await openWith(cfg); else showUnlock();
  }

  function showUnlock(error = '') {
    $('#loading').classList.add('hidden');
    $('#app').classList.add('hidden');
    $('#unlock').classList.remove('hidden');
    $('#unlock-error').textContent = error;
  }

  async function openWith(cfg) {
    $('#unlock-error').textContent = 'Unlocking…';
    try {
      const { offline } = await Store.open(cfg);
      $('#loading').classList.add('hidden');
      $('#unlock').classList.add('hidden');
      $('#app').classList.remove('hidden');
      $('#unlock-error').textContent = '';
      setStatus(offline ? 'offline' : (Store.isDirty ? 'saving' : 'saved'));
      resetExpenseForm();
      resetRecurringForm();
      showTab(location.hash.slice(1) || 'home', true);
    } catch (e) {
      console.error(e);
      const msg = e.status === 401 ? 'That token is invalid or has expired.'
        : e.status === 403 || e.status === 404 ? `Can't open ${cfg.owner}/${cfg.repo}. Check the repo name and that the token has Contents: Read and write on it.`
        : `Couldn't load your data (${e.message}).`;
      showUnlock(msg);
    }
  }

  $('#unlock-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    openWith({ owner: f.get('owner').trim(), repo: f.get('repo').trim(), token: f.get('token').trim(), path: 'data.json' });
  });
  $('#toggle-token').addEventListener('click', () => {
    const i = $('#unlock-form').token;
    i.type = i.type === 'password' ? 'text' : 'password';
  });

  function setStatus(s, err) {
    const el = $('#sync-status');
    const labels = { saving: '⏳ Saving…', saved: '✓ Synced', offline: '⚠ Offline', error: '⚠ Not synced' };
    el.textContent = labels[s] || '';
    el.className = 'sync' + (s === 'error' || s === 'offline' ? ' error' : '');
    el.title = s === 'offline' ? 'Saved on this device. Will sync when you are back online.'
      : err ? `${err.message}. Tap to retry.` : '';
    if (s === 'error' && [401, 403, 404].includes(err?.status)) {
      toast('GitHub refused access. Lock in More → Settings and unlock with a token that has access to the data repo.');
    }
    // Re-render after sync (a merge may have pulled in other devices' changes), but not
    // while a form might hold unsaved input.
    if (s === 'saved' && !['settings', 'add', 'recurring'].includes(currentTab)) renderAll();
  }
  Store.onStatus(setStatus);
  $('#sync-status').addEventListener('click', () => Store.syncNow());

  // ---------- Navigation ----------
  const TITLES = { home: 'Home', list: 'Expenses', add: 'Add expense', summary: 'Summary', more: 'More',
    vendors: 'Vendors', recurring: 'Recurring', settings: 'Settings' };
  const NAV_OF = { vendors: 'more', recurring: 'more', settings: 'more' };
  let currentTab = 'home';

  // Both the bottom nav (phone) and the sidebar (laptop) use data-tab buttons.
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-tab]');
    if (!b) return;
    if (b.dataset.tab === 'add' && currentTab !== 'add') resetExpenseForm();
    showTab(b.dataset.tab);
  });
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-goto]');
    if (g) showTab(g.dataset.goto);
  });
  window.addEventListener('hashchange', () => {
    const t = location.hash.slice(1);
    if (D() && TITLES[t] && t !== currentTab) showTab(t, true);
  });

  function showTab(name, fromHash) {
    if (!TITLES[name]) name = 'home';
    if (name === 'more' && wideScreen.matches) name = 'settings'; // the sidebar replaces the More menu
    currentTab = name;
    if (!fromHash && location.hash.slice(1) !== name) location.hash = name;
    const navTab = NAV_OF[name] || name;
    $$('#nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === navTab));
    $$('.sidenav nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    $$('.tab').forEach(t => t.classList.toggle('hidden', t.id !== `tab-${name}`));
    $('#page-title').textContent = name === 'add' && ef.id.value ? 'Edit expense' : TITLES[name];
    renderAll();
    window.scrollTo(0, 0);
  }

  // ---------- Select & chip helpers ----------
  function fillSelect(sel, items, blank) {
    const current = sel.value;
    const opts = [...items];
    if (current && !opts.includes(current)) opts.push(current);
    sel.innerHTML = (blank != null ? `<option value="">${esc(blank)}</option>` : '') +
      opts.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
    sel.value = current && opts.includes(current) ? current : (blank != null ? '' : opts[0] || '');
  }
  function setSelect(sel, value) {
    if (value && ![...sel.options].some(o => o.value === value)) sel.add(new Option(value, value));
    sel.value = value || '';
  }
  const allVendors = () => [...new Set([...D().vendors, ...D().expenses.map(e => e.vendor).filter(Boolean)])]
    .sort((a, b) => a.localeCompare(b));

  function populateSelects() {
    const d = D();
    fillSelect(rf.category, d.categories);
    fillSelect(rf.paymentMethod, d.paymentMethods);
    fillSelect(rf.stage, d.stages, '—');
    fillSelect(ef.stage, d.stages, '—');
    fillSelect(ef.unit, d.units, '—');
    const f = $('#filters');
    fillSelect($('[name=category]', f), d.categories, 'All');
    fillSelect($('[name=stage]', f), d.stages, 'All');
    fillSelect($('[name=vendor]', f), allVendors(), 'All');
    fillSelect($('[name=paymentMethod]', f), d.paymentMethods, 'All');
    $('#vendor-list').innerHTML = allVendors().map(v => `<option value="${esc(v)}">`).join('');
    renderChips();
  }

  // ---------- Expense form ----------
  const ef = $('#expense-form');
  const rf = $('#recurring-form');

  function renderChips() {
    const cats = [...D().categories];
    if (ef.category.value && !cats.includes(ef.category.value)) cats.push(ef.category.value);
    $('#category-chips').innerHTML = cats.map(c =>
      `<button type="button" class="chip-btn${c === ef.category.value ? ' active' : ''}" data-cat="${esc(c)}"><span class="ic">${iconFor(c)}</span>${esc(c)}</button>`).join('');
    const pms = [...D().paymentMethods];
    if (ef.paymentMethod.value && !pms.includes(ef.paymentMethod.value)) pms.push(ef.paymentMethod.value);
    $('#payment-pills').innerHTML = pms.map(p =>
      `<button type="button" class="pill${p === ef.paymentMethod.value ? ' active' : ''}" data-pm="${esc(p)}">${esc(p)}</button>`).join('');
    $$('#date-pills .pill').forEach(b => b.classList.toggle('active', ef.date.value === daysAgo(Number(b.dataset.days))));
  }
  function setCategory(c) { ef.category.value = c || ''; renderChips(); }
  function setPayment(p) { ef.paymentMethod.value = p || ''; renderChips(); }

  $('#category-chips').addEventListener('click', e => {
    const b = e.target.closest('[data-cat]');
    if (b) setCategory(b.dataset.cat);
  });
  $('#payment-pills').addEventListener('click', e => {
    const b = e.target.closest('[data-pm]');
    if (b) setPayment(b.dataset.pm);
  });
  $('#date-pills').addEventListener('click', e => {
    const b = e.target.closest('[data-days]');
    if (b) { ef.date.value = daysAgo(Number(b.dataset.days)); renderChips(); }
  });
  ef.date.addEventListener('change', renderChips);

  function updateAmountHint() {
    const q = toNum(ef.quantity.value), r = toNum(ef.rate.value), a = toNum(ef.amount.value);
    $('#amount-hint').textContent = q != null && r != null
      ? `${num.format(q)} ${ef.unit.value || ''} × ${fmt(r)} = ${fmt(round2(q * r))}`
      : a ? (a >= 1e5 ? `${fmt(a)} (${fmtShort(a)})` : fmt(a)) : '';
  }
  for (const name of ['quantity', 'rate']) {
    ef[name].addEventListener('input', () => {
      const q = toNum(ef.quantity.value), r = toNum(ef.rate.value);
      if (q != null && r != null) ef.amount.value = round2(q * r);
      updateAmountHint();
    });
  }
  ef.unit.addEventListener('change', updateAmountHint);
  ef.amount.addEventListener('input', updateAmountHint);

  function resetExpenseForm(category) {
    ef.reset();
    ef.id.value = '';
    ef.category.value = category || '';
    ef.paymentMethod.value = '';
    ef.date.value = todayStr();
    populateSelects();
    setSelect(ef.stage, localStorage.getItem('hx.lastStage') || '');
    const lastPm = localStorage.getItem('hx.lastPayment');
    setPayment(lastPm && D().paymentMethods.includes(lastPm) ? lastPm : D().paymentMethods[0]);
    $('#cancel-edit').hidden = true;
    $('#delete-edit').hidden = true;
    $('#save-expense').textContent = 'Save expense';
    updateAmountHint();
  }

  function editExpense(id) {
    const e = D().expenses.find(x => x.id === id);
    if (!e) return;
    ef.id.value = e.id;
    showTab('add');
    ef.date.value = e.date;
    ef.category.value = e.category;
    ef.paymentMethod.value = e.paymentMethod;
    setSelect(ef.stage, e.stage);
    ef.vendor.value = e.vendor || '';
    ef.quantity.value = e.quantity ?? '';
    setSelect(ef.unit, e.unit);
    ef.rate.value = e.rate ?? '';
    ef.amount.value = e.amount;
    ef.note.value = e.note || '';
    renderChips();
    $('#cancel-edit').hidden = false;
    $('#delete-edit').hidden = false;
    $('#save-expense').textContent = 'Update expense';
    updateAmountHint();
  }

  ef.addEventListener('submit', ev => {
    ev.preventDefault();
    if (!ef.category.value) return toast('Pick a category');
    if (!ef.paymentMethod.value) return toast('Pick how you paid');
    const existing = ef.id.value && D().expenses.find(x => x.id === ef.id.value);
    const e = {
      ...(existing || {}),
      id: ef.id.value || Store.uid(),
      date: ef.date.value,
      category: ef.category.value,
      stage: ef.stage.value,
      vendor: ef.vendor.value.trim(),
      quantity: toNum(ef.quantity.value),
      unit: ef.unit.value,
      rate: toNum(ef.rate.value),
      amount: toNum(ef.amount.value) || 0,
      paymentMethod: ef.paymentMethod.value,
      note: ef.note.value.trim(),
      recurringId: existing ? existing.recurringId ?? null : null,
    };
    Store.upsertExpense(e);
    localStorage.setItem('hx.lastStage', e.stage);
    localStorage.setItem('hx.lastPayment', e.paymentMethod);
    toast(existing ? 'Expense updated' : `✓ Saved ${fmt(e.amount)} · ${e.category}`);
    resetExpenseForm();
    showTab(existing ? 'list' : 'home');
  });
  $('#cancel-edit').addEventListener('click', () => { resetExpenseForm(); history.back(); });
  $('#delete-edit').addEventListener('click', () => {
    const id = ef.id.value;
    resetExpenseForm();
    deleteWithUndo(id);
    showTab('list');
  });

  // ---------- Expense rows (shared by list, home, vendors) ----------
  function expenseRow(e) {
    const qty = e.quantity != null ? `${num.format(e.quantity)} ${esc(e.unit)}${e.rate != null ? ` × ${fmt(e.rate)}` : ''}` : '';
    const chips = [e.stage && `<span class="chip">${esc(e.stage)}</span>`, `<span class="chip">${esc(e.paymentMethod)}</span>`,
      e.recurringId && '<span class="chip">🔁 Monthly</span>'].filter(Boolean).join('');
    return `<div class="expense" data-row="${esc(e.id)}">
      <div class="ic">${iconFor(e.category)}</div>
      <div>
        <div class="title">${esc(e.vendor || e.category)}</div>
        <div class="meta">${e.vendor ? `${esc(e.category)} · ` : ''}${qty || dateLabel(e.date)}</div>
      </div>
      <div>
        <div class="amount">${fmt(e.amount)}</div>
        <div class="sub">${qty ? dateLabel(e.date) : ''}</div>
      </div>
      <button class="row-edit" data-edit="${esc(e.id)}" title="Edit" aria-label="Edit">✏️</button>
      <div class="row-actions">
        <div style="flex:1">${chips}${e.note ? `<div class="meta">${esc(e.note)}</div>` : ''}</div>
        <button class="btn small" data-edit="${esc(e.id)}">✏️ Edit</button>
        <button class="btn small danger" data-del="${esc(e.id)}">🗑 Delete</button>
      </div>
    </div>`;
  }

  document.addEventListener('click', e => {
    const edit = e.target.closest('[data-edit]');
    if (edit) return editExpense(edit.dataset.edit);
    const del = e.target.closest('[data-del]');
    if (del) {
      deleteWithUndo(del.dataset.del);
      return;
    }
    const row = e.target.closest('[data-row]');
    if (row && !e.target.closest('button')) {
      // Laptop: click a row to edit it. Phone: tap to expand, then Edit / Delete.
      if (wideScreen.matches) return editExpense(row.dataset.row);
      const wasOpen = row.classList.contains('open');
      $$('.expense.open').forEach(r => r.classList.remove('open'));
      row.classList.toggle('open', !wasOpen);
    }
  });

  function deleteWithUndo(id) {
    const x = D().expenses.find(i => i.id === id);
    if (!x) return;
    Store.deleteExpense(x.id);
    renderAll();
    // Restore under a new id: the old one is tombstoned so other devices drop it too.
    toast(`Deleted ${fmt(x.amount)}`, 'Undo', () => { Store.upsertExpense({ ...x, id: Store.uid() }); renderAll(); });
  }

  function emptyState(icon, text, cta) {
    return `<div class="empty"><span class="big-ic">${icon}</span>${text}${cta ? `<div style="margin-top:12px"><button class="btn primary" data-goto="add">＋ Add expense</button></div>` : ''}</div>`;
  }

  // ---------- Home ----------
  function renderHome() {
    const ex = D().expenses;
    const total = sum(ex);
    const thisM = sum(ex.filter(e => e.date.startsWith(monthKey(0))));
    const lastM = sum(ex.filter(e => e.date.startsWith(monthKey(-1))));
    const first = ex.reduce((a, e) => (!a || e.date < a ? e.date : a), '');
    $('#hero-total').textContent = fmt0(total);
    $('#hero-sub').textContent = ex.length
      ? `${total >= 1e5 ? `${fmtShort(total)} · ` : ''}${ex.length} expense${ex.length === 1 ? '' : 's'} since ${new Date(first + 'T00:00').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}`
      : 'Add your first expense to get started';

    let delta = '';
    if (lastM > 0) {
      const pct = Math.round(((thisM - lastM) / lastM) * 100);
      delta = `${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct)}% vs last month`;
    }
    const week = sum(ex.filter(e => e.date >= daysAgo(6)));
    $('#home-tiles').innerHTML = `
      <div class="tile"><div class="label">This month</div><div class="value">${fmtShort(thisM)}</div><div class="delta">${delta || '&nbsp;'}</div></div>
      <div class="tile"><div class="label">Last 7 days</div><div class="value">${fmtShort(week)}</div><div class="delta">Last month: ${fmtShort(lastM)}</div></div>`;

    // Quick add: most-used categories first, then the list order.
    const counts = {};
    ex.forEach(e => (counts[e.category] = (counts[e.category] || 0) + 1));
    const quick = [...new Set([...Object.keys(counts).sort((a, b) => counts[b] - counts[a]), ...D().categories])].slice(0, 8);
    $('#quick-add').innerHTML = quick.map(c =>
      `<button class="chip-btn" data-quick="${esc(c)}"><span class="ic">${iconFor(c)}</span>${esc(c)}</button>`).join('');

    const recent = [...ex].sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 5);
    $('#recent').innerHTML = recent.length
      ? `<div class="list-card" style="margin:0 -16px -16px">${recent.map(expenseRow).join('')}</div>`
      : emptyState('🧾', 'No expenses yet', true);

    const cats = groupTotals('category').slice(0, 5);
    const max = cats[0]?.[1] || 1;
    $('#home-cats').innerHTML = cats.length ? cats.map(([c, v]) => `
      <div class="hbar"><span>${iconFor(c)} ${esc(c)}</span><span class="val">${fmtShort(v)} <span class="muted small">${Math.round((v / total) * 100)}%</span></span>
      <div class="track"><div class="fill" style="width:${(v / max) * 100}%"></div></div></div>`).join('')
      : '<p class="muted small">Your spending by category will show up here.</p>';
  }
  $('#quick-add').addEventListener('click', e => {
    const b = e.target.closest('[data-quick]');
    if (!b) return;
    resetExpenseForm(b.dataset.quick);
    showTab('add');
    ef.amount.focus();
  });

  // ---------- List & filters ----------
  const filtersEl = $('#filters');
  const fval = name => $(`[name=${name}]`, filtersEl).value;
  filtersEl.addEventListener('input', () => { $$('#period-pills [data-period]').forEach(p => p.classList.remove('active')); renderList(); });
  $('#search').addEventListener('input', () => renderList());
  $('#toggle-filters').addEventListener('click', () => filtersEl.classList.toggle('hidden'));
  $('#clear-filters').addEventListener('click', () => {
    $$('input, select', filtersEl).forEach(i => (i.value = ''));
    $('#search').value = '';
    setPeriod('all');
  });
  $('#period-pills').addEventListener('click', e => {
    const b = e.target.closest('[data-period]');
    if (b) setPeriod(b.dataset.period);
  });

  function setPeriod(p) {
    const y = new Date().getFullYear();
    const lastDay = ym => { const [yy, mm] = ym.split('-').map(Number); return `${ym}-${pad(new Date(yy, mm, 0).getDate())}`; };
    const ranges = {
      all: ['', ''],
      'this-month': [`${monthKey(0)}-01`, lastDay(monthKey(0))],
      'last-month': [`${monthKey(-1)}-01`, lastDay(monthKey(-1))],
      'this-year': [`${y}-01-01`, `${y}-12-31`],
    };
    [$('[name=from]', filtersEl).value, $('[name=to]', filtersEl).value] = ranges[p];
    $$('#period-pills [data-period]').forEach(b => b.classList.toggle('active', b.dataset.period === p));
    renderList();
  }

  function filtered() {
    const q = $('#search').value.trim().toLowerCase();
    const [from, to, cat, stage, vendor, pm] = ['from', 'to', 'category', 'stage', 'vendor', 'paymentMethod'].map(fval);
    return D().expenses.filter(e =>
      (!from || e.date >= from) && (!to || e.date <= to) &&
      (!cat || e.category === cat) && (!stage || e.stage === stage) &&
      (!vendor || e.vendor === vendor) && (!pm || e.paymentMethod === pm) &&
      (!q || `${e.note} ${e.vendor} ${e.category} ${e.stage}`.toLowerCase().includes(q))
    ).sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  function renderList() {
    const n = ['category', 'stage', 'vendor', 'paymentMethod'].filter(k => fval(k)).length;
    $('#filter-count').textContent = n || '';
    const list = filtered();
    $('#filtered-total').innerHTML = `${list.length} item${list.length === 1 ? '' : 's'} · <b>${fmt(sum(list))}</b>`;
    if (!list.length) {
      $('#expense-list').innerHTML = D().expenses.length ? emptyState('🔍', 'Nothing matches these filters') : emptyState('🧾', 'No expenses yet', true);
      return;
    }
    const groups = new Map();
    for (const e of list) {
      const k = e.date.slice(0, 7);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(e);
    }
    $('#expense-list').innerHTML = [...groups].map(([m, items]) => `
      <div class="month-group">
        <h3><span>${monthLabel(m)}</span><span>${fmt(sum(items))}</span></h3>
        <div class="card list-card">${items.map(expenseRow).join('')}</div>
      </div>`).join('');
  }

  // ---------- CSV ----------
  $('#export-csv').addEventListener('click', () => {
    const cell = v => {
      let s = String(v ?? '');
      if (/^[=+\-@]/.test(s) && isNaN(Number(s))) s = "'" + s; // stop spreadsheets running it as a formula
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const head = ['Date', 'Category', 'Stage', 'Vendor', 'Quantity', 'Unit', 'Rate', 'Amount', 'Payment method', 'Note'];
    const rows = filtered().map(e => [e.date, e.category, e.stage, e.vendor, e.quantity, e.unit, e.rate, e.amount, e.paymentMethod, e.note]);
    const csv = '﻿' + [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n');
    download(`house-expenses-${todayStr()}.csv`, csv, 'text/csv;charset=utf-8');
  });

  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- Summary ----------
  const charts = {};
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  function groupTotals(key, order) {
    const m = new Map();
    for (const e of D().expenses) {
      const k = e[key] || 'Not set';
      m.set(k, (m.get(k) || 0) + (Number(e.amount) || 0));
    }
    let entries = [...m];
    if (order) entries.sort((a, b) => (order.indexOf(a[0]) + 1 || 999) - (order.indexOf(b[0]) + 1 || 999));
    else entries.sort((a, b) => b[1] - a[1]);
    return entries;
  }

  function barChart(id, entries, horizontal) {
    if (charts[id]) charts[id].destroy();
    const canvas = $(`#${id}`);
    const box = canvas.parentElement;
    if (!entries.length) { canvas.hidden = true; box.style.height = 'auto'; box.querySelector('.empty') || box.insertAdjacentHTML('beforeend', '<p class="empty">No data yet</p>'); return; }
    canvas.hidden = false;
    box.querySelector('.empty')?.remove();
    if (typeof Chart === 'undefined') return;
    box.style.height = horizontal ? `${Math.max(120, entries.length * 32 + 40)}px` : '240px';
    const text = cssVar('--text-secondary'), grid = cssVar('--grid');
    const valueAxis = { beginAtZero: true, grid: { color: grid }, border: { display: false },
      ticks: { color: text, maxTicksLimit: 5, callback: v => fmtShort(v) } };
    const catAxis = { grid: { display: false }, border: { color: grid }, ticks: { color: text, autoSkip: !horizontal } };
    charts[id] = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: entries.map(e => e[0]),
        datasets: [{ data: entries.map(e => e[1]), backgroundColor: cssVar('--series-1'),
          borderRadius: 4, borderSkipped: 'start', maxBarThickness: 22 }],
      },
      options: {
        indexAxis: horizontal ? 'y' : 'x',
        maintainAspectRatio: false,
        animation: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: c => fmt(c.parsed[horizontal ? 'x' : 'y']) } },
        },
        scales: horizontal ? { x: valueAxis, y: catAxis } : { x: catAxis, y: valueAxis },
      },
    });
  }

  function renderSummary() {
    const ex = D().expenses;
    const total = sum(ex);
    const thisMonth = monthKey(0);
    const byCat = groupTotals('category');
    const months = [];
    if (ex.length) {
      let [y, m] = ex.reduce((a, e) => (e.date < a ? e.date : a), thisMonth).slice(0, 7).split('-').map(Number);
      const last = ex.reduce((a, e) => (e.date.slice(0, 7) > a ? e.date.slice(0, 7) : a), thisMonth);
      while (`${y}-${pad(m)}` <= last) { months.push(`${y}-${pad(m)}`); if (++m > 12) { m = 1; y++; } }
    }
    const pastMonths = months.filter(mo => mo <= thisMonth);
    $('#tiles').innerHTML = [
      ['Total spent', fmtShort(total)],
      ['This month', fmtShort(sum(ex.filter(e => e.date.startsWith(thisMonth))))],
      ['Avg per month', fmtShort(pastMonths.length ? total / pastMonths.length : 0)],
      ['Top category', byCat[0] ? `${iconFor(byCat[0][0])} ${esc(byCat[0][0])}` : '—'],
    ].map(([l, v]) => `<div class="tile"><div class="label">${l}</div><div class="value">${v}</div></div>`).join('');

    // Every month from the first expense to now, so gaps show as empty months.
    barChart('chart-month', months.slice(-24).map(mo => [monthShort(mo), sum(ex.filter(e => e.date.startsWith(mo)))]), false);
    barChart('chart-category', byCat, true);
    barChart('chart-stage', groupTotals('stage', D().stages), true);
    barChart('chart-payment', groupTotals('paymentMethod'), true);

    // Materials: quantity totals per category + unit.
    const mats = new Map();
    for (const e of ex) {
      if (e.quantity == null || !e.unit) continue;
      const k = `${e.category}|${e.unit}`;
      const cur = mats.get(k) || { category: e.category, unit: e.unit, qty: 0, amount: 0 };
      cur.qty += Number(e.quantity) || 0;
      cur.amount += Number(e.amount) || 0;
      mats.set(k, cur);
    }
    const rows = [...mats.values()].sort((a, b) => b.amount - a.amount);
    $('#materials').innerHTML = rows.length ? `<table>
      <tr><th>Material</th><th class="num">Quantity</th><th class="num">Spent</th><th class="num">Avg rate</th></tr>
      ${rows.map(r => `<tr><td>${iconFor(r.category)} ${esc(r.category)}</td><td class="num">${num.format(r.qty)} ${esc(r.unit)}</td>
        <td class="num">${fmt0(r.amount)}</td><td class="num">${r.qty ? `${fmt(r.amount / r.qty)}/${esc(r.unit)}` : '—'}</td></tr>`).join('')}
    </table>` : '<p class="muted small">Add expenses with a quantity and unit (e.g. 50 bags of cement) to see material totals here.</p>';
  }

  // ---------- Vendors ----------
  $('#vendor-search').addEventListener('input', () => renderVendors());
  function renderVendors() {
    const q = $('#vendor-search').value.trim().toLowerCase();
    const m = new Map();
    for (const e of D().expenses) {
      const k = e.vendor || '(no vendor)';
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(e);
    }
    const rows = [...m].filter(([v]) => !q || v.toLowerCase().includes(q))
      .map(([v, items]) => ({ v, items: items.sort((a, b) => b.date.localeCompare(a.date)), total: sum(items) }))
      .sort((a, b) => b.total - a.total);
    $('#vendor-summary').innerHTML = rows.length ? rows.map(r => `
      <details class="card">
        <summary><div><b>${iconFor(r.items[0].category)} ${esc(r.v)}</b><div class="muted small">${r.items.length} payment${r.items.length === 1 ? '' : 's'} · last ${dateLabel(r.items[0].date)}</div></div><span class="v-amt">${fmt0(r.total)}</span></summary>
        <div class="list-card" style="margin:12px -16px -16px; border-top:1px solid var(--border)">${r.items.map(expenseRow).join('')}</div>
      </details>`).join('') : emptyState('🏪', q ? 'No vendors match' : 'Vendors you pay will show up here');
  }

  // ---------- Recurring ----------
  function resetRecurringForm() {
    populateSelects();
    rf.reset();
    rf.id.value = '';
    rf.startMonth.value = monthKey(0);
    $('#rec-title').textContent = 'Add recurring expense';
    $('#rec-cancel').hidden = true;
  }

  rf.addEventListener('submit', ev => {
    ev.preventDefault();
    const t = {
      id: rf.id.value || Store.uid(),
      name: rf.name.value.trim(),
      amount: toNum(rf.amount.value) || 0,
      category: rf.category.value,
      stage: rf.stage.value,
      vendor: rf.vendor.value.trim(),
      paymentMethod: rf.paymentMethod.value,
      dayOfMonth: Math.min(31, Math.max(1, Number(rf.dayOfMonth.value) || 1)),
      startMonth: rf.startMonth.value,
      endMonth: rf.endMonth.value || '',
      active: rf.active.checked,
    };
    const before = D().expenses.length;
    Store.upsertRecurring(t);
    const added = D().expenses.length - before;
    toast(added ? `Saved. Added ${added} entr${added === 1 ? 'y' : 'ies'} so far.` : 'Saved');
    resetRecurringForm();
    renderAll();
  });
  $('#rec-cancel').addEventListener('click', resetRecurringForm);

  $('#recurring-list').addEventListener('click', e => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const t = D().recurring.find(r => r.id === b.dataset.id);
    if (!t) return;
    if (b.dataset.act === 'edit') {
      rf.id.value = t.id; rf.name.value = t.name; rf.amount.value = t.amount;
      setSelect(rf.category, t.category); setSelect(rf.stage, t.stage); rf.vendor.value = t.vendor || '';
      setSelect(rf.paymentMethod, t.paymentMethod); rf.dayOfMonth.value = t.dayOfMonth;
      rf.startMonth.value = t.startMonth; rf.endMonth.value = t.endMonth || ''; rf.active.checked = t.active;
      $('#rec-title').textContent = 'Edit recurring expense';
      $('#rec-cancel').hidden = false;
      window.scrollTo(0, 0);
    } else if (b.dataset.act === 'del' && confirm(`Delete recurring "${t.name}"? Expenses already added stay.`)) {
      Store.deleteRecurring(t.id);
      renderAll();
    }
  });

  function renderRecurring() {
    const list = D().recurring;
    $('#recurring-list').innerHTML = list.length ? `<div class="card list-card">${list.map(t => `
      <div class="expense open" style="cursor:default">
        <div class="ic">${iconFor(t.category)}</div>
        <div>
          <div class="title">${esc(t.name)} ${t.active ? '' : '<span class="chip">Paused</span>'}</div>
          <div class="meta">Day ${t.dayOfMonth} each month · from ${monthShort(t.startMonth)}${t.endMonth ? ` to ${monthShort(t.endMonth)}` : ''}</div>
        </div>
        <div class="amount">${fmt(t.amount)}</div>
        <div class="row-actions">
          <div style="flex:1"><span class="chip">${esc(t.category)}</span><span class="chip">${esc(t.paymentMethod)}</span>${t.vendor ? `<span class="chip">${esc(t.vendor)}</span>` : ''}</div>
          <button class="btn small" data-act="edit" data-id="${esc(t.id)}">✏️ Edit</button>
          <button class="btn small danger" data-act="del" data-id="${esc(t.id)}">🗑</button>
        </div>
      </div>`).join('')}</div>` : '';
  }

  // ---------- Settings ----------
  const LISTS = [['categories', 'Categories'], ['stages', 'Construction stages'], ['units', 'Units'],
    ['paymentMethods', 'Payment methods'], ['vendors', 'Vendors']];

  function renderSettings() {
    $('#lists-editor').innerHTML = LISTS.map(([k, label]) =>
      `<label>${label}<textarea data-list="${k}">${esc(D()[k].join('\n'))}</textarea></label>`).join('');
    const cfg = Store.getConfig();
    $('#device-info').textContent = cfg ? `Connected to ${cfg.owner}/${cfg.repo}.` : '';
  }

  $('#save-lists').addEventListener('click', () => {
    for (const ta of $$('#lists-editor textarea')) {
      const values = [...new Set(ta.value.split('\n').map(s => s.trim()).filter(Boolean))];
      if (ta.dataset.list !== 'vendors' && !values.length) return toast(`${ta.dataset.list} can't be empty`);
      if (JSON.stringify(values) !== JSON.stringify(D()[ta.dataset.list])) Store.setList(ta.dataset.list, values);
    }
    toast('Lists saved');
    populateSelects();
  });

  $('#backup-download').addEventListener('click', () =>
    download(`house-expenses-backup-${todayStr()}.json`, JSON.stringify(D(), null, 2), 'application/json'));

  $('#backup-restore').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.expenses)) throw new Error('Not a backup file');
      if (!confirm(`Replace all current data with this backup (${data.expenses.length} expenses)?`)) return;
      Store.replaceAll(data);
      toast('Backup restored');
      renderAll();
    } catch (err) {
      alert(`Couldn't restore: ${err.message}`);
    }
  });

  $('#lock').addEventListener('click', () => {
    if (Store.isDirty && !confirm('Some changes haven\'t synced to GitHub yet and will be lost. Lock anyway?')) return;
    Store.lock();
    $('#unlock-form').token.value = '';
    history.replaceState(null, '', location.pathname);
    showUnlock();
  });

  // ---------- Install hint ----------
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  $('#install-hint').textContent = standalone ? '' : /iphone|ipad/i.test(navigator.userAgent)
    ? 'Tip: tap Share → “Add to Home Screen” to use this like an app.'
    : 'Tip: use your browser menu → “Install app” or “Add to Home screen” to use this like an app.';
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  // ---------- Render ----------
  function renderAll() {
    if (!D()) return;
    populateSelects();
    ({ home: renderHome, list: renderList, summary: renderSummary, vendors: renderVendors,
      recurring: renderRecurring, settings: renderSettings })[currentTab]?.();
  }

  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => currentTab === 'summary' && renderSummary());
  boot();
})();
