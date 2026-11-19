// UI wiring for the house expense tracker.
(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
  const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  const num = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
  const fmt = n => inr.format(n || 0);
  const pad = n => String(n).padStart(2, '0');
  const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const monthLabel = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }); };
  const dateLabel = d => new Date(d + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const toNum = v => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
  const round2 = n => Math.round(n * 100) / 100;
  const sum = arr => arr.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const D = () => Store.data;

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.add('hidden'), 2200);
  }

  // ---------- Boot / unlock ----------
  async function boot() {
    const cfg = Store.getConfig();
    if (cfg) await openWith(cfg); else showUnlock();
  }

  function showUnlock(error = '') {
    $('#app').classList.add('hidden');
    $('#unlock').classList.remove('hidden');
    $('#unlock-error').textContent = error;
  }

  async function openWith(cfg) {
    $('#unlock-error').textContent = 'Loading…';
    try {
      const { offline } = await Store.open(cfg);
      $('#unlock').classList.add('hidden');
      $('#app').classList.remove('hidden');
      $('#unlock-error').textContent = '';
      setStatus(offline ? 'offline' : (Store.isDirty ? 'saving' : 'saved'));
      resetExpenseForm();
      resetRecurringForm();
      renderAll();
    } catch (e) {
      console.error(e);
      const msg = e.status === 401 ? 'The token is invalid or expired.'
        : e.status === 403 || e.status === 404 ? `Can't access ${cfg.owner}/${cfg.repo}. Check the repo name and that the token has Contents: Read and write on it.`
        : `Couldn't load your data (${e.message}).`;
      showUnlock(msg);
    }
  }

  $('#unlock-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    openWith({ owner: f.get('owner').trim(), repo: f.get('repo').trim(), token: f.get('token').trim(), path: 'data.json' });
  });

  function setStatus(s, err) {
    const el = $('#sync-status');
    const labels = { saving: '⏳ Saving…', saved: '✓ Saved', offline: '⚠ Offline: saved on this device', error: '⚠ Sync failed, will retry' };
    el.textContent = labels[s] || '';
    el.className = 'sync' + (s === 'error' || s === 'offline' ? ' error' : '');
    el.title = err ? err.message : '';
    // Re-render after sync (a merge may have pulled in other devices' changes), but not
    // while the settings textareas might hold unsaved edits.
    if (s === 'saved' && currentTab !== 'settings') renderAll();
  }
  Store.onStatus(setStatus);

  // ---------- Tabs ----------
  let currentTab = 'add';
  $('#tabs').addEventListener('click', e => {
    const b = e.target.closest('button[data-tab]');
    if (b) showTab(b.dataset.tab);
  });
  function showTab(name) {
    currentTab = name;
    $$('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    $$('.tab').forEach(t => t.classList.toggle('hidden', t.id !== `tab-${name}`));
    renderAll();
    window.scrollTo(0, 0);
  }

  // ---------- Select helpers ----------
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
    for (const form of [$('#expense-form'), $('#recurring-form')]) {
      fillSelect(form.category, d.categories);
      fillSelect(form.stage, d.stages, '—');
      fillSelect(form.paymentMethod, d.paymentMethods);
    }
    fillSelect($('#expense-form').unit, d.units, '—');
    const f = $('#filters');
    fillSelect($('[name=category]', f), d.categories, 'All categories');
    fillSelect($('[name=stage]', f), d.stages, 'All stages');
    fillSelect($('[name=vendor]', f), allVendors(), 'All vendors');
    fillSelect($('[name=paymentMethod]', f), d.paymentMethods, 'All payment methods');
    $('#vendor-list').innerHTML = allVendors().map(v => `<option value="${esc(v)}">`).join('');
  }

  // ---------- Expense form ----------
  const ef = $('#expense-form');

  function updateAmountHint() {
    const q = toNum(ef.quantity.value), r = toNum(ef.rate.value);
    $('#amount-hint').textContent = q != null && r != null
      ? `${num.format(q)} ${ef.unit.value || ''} × ${fmt(r)} = ${fmt(round2(q * r))}` : '';
  }
  for (const name of ['quantity', 'rate']) {
    ef[name].addEventListener('input', () => {
      const q = toNum(ef.quantity.value), r = toNum(ef.rate.value);
      if (q != null && r != null) ef.amount.value = round2(q * r);
      updateAmountHint();
    });
  }
  ef.unit.addEventListener('change', updateAmountHint);

  function resetExpenseForm() {
    populateSelects();
    const keepDate = ef.date.value || todayStr();
    ef.reset();
    ef.id.value = '';
    ef.date.value = keepDate;
    setSelect(ef.stage, localStorage.getItem('hx.lastStage') || '');
    const lastPm = localStorage.getItem('hx.lastPayment');
    if (lastPm && D().paymentMethods.includes(lastPm)) ef.paymentMethod.value = lastPm;
    $('#form-title').textContent = 'Add expense';
    $('#cancel-edit').hidden = true;
    updateAmountHint();
  }

  function editExpense(id) {
    const e = D().expenses.find(x => x.id === id);
    if (!e) return;
    showTab('add');
    ef.id.value = e.id;
    ef.date.value = e.date;
    setSelect(ef.category, e.category);
    setSelect(ef.stage, e.stage);
    ef.vendor.value = e.vendor || '';
    ef.quantity.value = e.quantity ?? '';
    setSelect(ef.unit, e.unit);
    ef.rate.value = e.rate ?? '';
    ef.amount.value = e.amount;
    setSelect(ef.paymentMethod, e.paymentMethod);
    ef.note.value = e.note || '';
    $('#form-title').textContent = 'Edit expense';
    $('#cancel-edit').hidden = false;
    updateAmountHint();
  }

  ef.addEventListener('submit', ev => {
    ev.preventDefault();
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
    toast(existing ? 'Expense updated' : `Saved ${fmt(e.amount)}`);
    const wasEdit = !!existing;
    resetExpenseForm();
    if (wasEdit) showTab('list');
    ef.category.focus();
  });
  $('#cancel-edit').addEventListener('click', () => { resetExpenseForm(); showTab('list'); });

  // ---------- List & filters ----------
  const filtersEl = $('#filters');
  filtersEl.addEventListener('input', () => renderList());
  $('#clear-filters').addEventListener('click', () => {
    $$('input, select', filtersEl).forEach(i => (i.value = ''));
    renderList();
  });

  function filtered() {
    const f = Object.fromEntries($$('input, select', filtersEl).map(i => [i.name, i.value]));
    const q = f.q.trim().toLowerCase();
    return D().expenses.filter(e =>
      (!f.from || e.date >= f.from) && (!f.to || e.date <= f.to) &&
      (!f.category || e.category === f.category) && (!f.stage || e.stage === f.stage) &&
      (!f.vendor || e.vendor === f.vendor) && (!f.paymentMethod || e.paymentMethod === f.paymentMethod) &&
      (!q || `${e.note} ${e.vendor} ${e.category}`.toLowerCase().includes(q))
    ).sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  function expenseRow(e) {
    const qty = e.quantity != null ? `${num.format(e.quantity)} ${esc(e.unit)}${e.rate != null ? ` × ${fmt(e.rate)}` : ''}` : '';
    return `<div class="expense">
      <div>
        <div class="title">${esc(e.category)}${e.vendor ? ` · ${esc(e.vendor)}` : ''}</div>
        <div class="meta">${dateLabel(e.date)}${qty ? ` · ${qty}` : ''}</div>
        <div class="meta">${e.stage ? `<span class="chip">${esc(e.stage)}</span>` : ''}<span class="chip">${esc(e.paymentMethod)}</span>${e.recurringId ? '<span class="chip">🔁</span>' : ''}${e.note ? ` ${esc(e.note)}` : ''}</div>
      </div>
      <div>
        <div class="amount">${fmt(e.amount)}</div>
        <div class="row-actions">
          <button class="btn small" data-edit="${esc(e.id)}">Edit</button>
          <button class="btn small danger" data-del="${esc(e.id)}">✕</button>
        </div>
      </div>
    </div>`;
  }

  function renderList() {
    const list = filtered();
    $('#filtered-total').innerHTML = `${list.length} expense${list.length === 1 ? '' : 's'} · Total <b>${fmt(sum(list))}</b>`;
    if (!list.length) { $('#expense-list').innerHTML = '<p class="empty">No expenses yet.</p>'; return; }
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

  document.addEventListener('click', e => {
    const edit = e.target.closest('[data-edit]');
    if (edit) return editExpense(edit.dataset.edit);
    const del = e.target.closest('[data-del]');
    if (del) {
      const x = D().expenses.find(i => i.id === del.dataset.del);
      if (x && confirm(`Delete ${x.category} ${fmt(x.amount)} on ${dateLabel(x.date)}?`)) {
        Store.deleteExpense(x.id);
        toast('Deleted');
        renderAll();
      }
    }
  });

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
    if (typeof Chart === 'undefined') return;
    const canvas = $(`#${id}`);
    if (horizontal) canvas.parentElement.style.height = `${Math.max(120, entries.length * 30 + 40)}px`;
    const text = cssVar('--text-secondary'), grid = cssVar('--grid');
    const valueAxis = { beginAtZero: true, grid: { color: grid }, border: { display: false },
      ticks: { color: text, callback: v => inr0.format(v).replace('₹', '₹ ') } };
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
    const thisMonth = todayStr().slice(0, 7);
    const monthTotal = sum(ex.filter(e => e.date.startsWith(thisMonth)));
    const byCat = groupTotals('category');
    $('#tiles').innerHTML = [
      ['Total spent', fmt(total)],
      [`This month (${monthLabel(thisMonth)})`, fmt(monthTotal)],
      ['Entries', ex.length],
      ['Top category', byCat[0] ? `${esc(byCat[0][0])}` : '—'],
    ].map(([l, v]) => `<div class="tile"><div class="label">${l}</div><div class="value">${v}</div></div>`).join('');

    // Every month from the first expense to now, so gaps show as empty months.
    const months = [];
    if (ex.length) {
      let [y, m] = ex.reduce((a, e) => (e.date < a ? e.date : a), thisMonth).slice(0, 7).split('-').map(Number);
      const last = ex.reduce((a, e) => (e.date.slice(0, 7) > a ? e.date.slice(0, 7) : a), thisMonth);
      while (`${y}-${pad(m)}` <= last) { months.push(`${y}-${pad(m)}`); if (++m > 12) { m = 1; y++; } }
    }
    const shown = months.slice(-24);
    barChart('chart-month', shown.map(mo => [monthLabel(mo), sum(ex.filter(e => e.date.startsWith(mo)))]), false);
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
      ${rows.map(r => `<tr><td>${esc(r.category)}</td><td class="num">${num.format(r.qty)} ${esc(r.unit)}</td>
        <td class="num">${fmt(r.amount)}</td><td class="num">${r.qty ? `${fmt(r.amount / r.qty)}/${esc(r.unit)}` : '—'}</td></tr>`).join('')}
    </table>` : '<p class="empty">Add expenses with a quantity and unit to see material totals.</p>';
  }

  // ---------- Vendors ----------
  function renderVendors() {
    const m = new Map();
    for (const e of D().expenses) {
      const k = e.vendor || '(no vendor)';
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(e);
    }
    const rows = [...m].map(([v, items]) => ({ v, items: items.sort((a, b) => b.date.localeCompare(a.date)), total: sum(items) }))
      .sort((a, b) => b.total - a.total);
    $('#vendor-summary').innerHTML = rows.length ? rows.map(r => `
      <details class="card">
        <summary><b>${esc(r.v)}</b> · ${fmt(r.total)} <span class="muted small">(${r.items.length} payment${r.items.length === 1 ? '' : 's'}, last ${dateLabel(r.items[0].date)})</span></summary>
        <div class="list-card" style="margin-top:10px">${r.items.map(expenseRow).join('')}</div>
      </details>`).join('') : '<p class="empty">No vendors yet.</p>';
  }

  // ---------- Recurring ----------
  const rf = $('#recurring-form');

  function resetRecurringForm() {
    populateSelects();
    rf.reset();
    rf.id.value = '';
    rf.startMonth.value = todayStr().slice(0, 7);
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
    const b = e.target.closest('button');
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
      <div class="expense">
        <div>
          <div class="title">${esc(t.name)} ${t.active ? '' : '<span class="chip">Paused</span>'}</div>
          <div class="meta">${esc(t.category)}${t.vendor ? ` · ${esc(t.vendor)}` : ''} · ${esc(t.paymentMethod)}</div>
          <div class="meta">Day ${t.dayOfMonth} of every month, from ${monthLabel(t.startMonth)}${t.endMonth ? ` to ${monthLabel(t.endMonth)}` : ''}</div>
        </div>
        <div>
          <div class="amount">${fmt(t.amount)}</div>
          <div class="row-actions">
            <button class="btn small" data-act="edit" data-id="${esc(t.id)}">Edit</button>
            <button class="btn small danger" data-act="del" data-id="${esc(t.id)}">✕</button>
          </div>
        </div>
      </div>`).join('')}</div>` : '<p class="empty">No recurring expenses.</p>';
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
    renderAll();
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
    showUnlock();
  });

  // ---------- Render ----------
  function renderAll() {
    if (!D()) return;
    populateSelects();
    if (currentTab === 'list') renderList();
    if (currentTab === 'summary') renderSummary();
    if (currentTab === 'vendors') renderVendors();
    if (currentTab === 'recurring') renderRecurring();
    if (currentTab === 'settings') renderSettings();
  }

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => currentTab === 'summary' && renderSummary());
  boot();
})();
