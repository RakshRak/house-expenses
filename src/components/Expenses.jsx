import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, Download, Receipt, X } from 'lucide-react';
import Store from '../lib/store.js';
import { fmt, sum, monthKey, lastDayOf, monthLabel, byNewest, todayStr, download, plural } from '../lib/format.js';
import { Field, Select, Empty, useApp } from './ui.jsx';
import ExpenseRow from './ExpenseRow.jsx';

const PERIODS = [['all', 'All time'], ['this-month', 'This month'], ['last-month', 'Last month'], ['this-year', 'This year']];
const NO_FILTERS = { from: '', to: '', category: '', stage: '', vendor: '', paymentMethod: '' };

function rangeFor(p) {
  const y = new Date().getFullYear();
  return {
    all: ['', ''],
    'this-month': [`${monthKey(0)}-01`, lastDayOf(monthKey(0))],
    'last-month': [`${monthKey(-1)}-01`, lastDayOf(monthKey(-1))],
    'this-year': [`${y}-01-01`, `${y}-12-31`],
  }[p];
}

export default function Expenses() {
  const { navigate } = useApp();
  const d = Store.data;
  const [q, setQ] = useState('');
  const [period, setPeriod] = useState('all');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [panel, setPanel] = useState(false);

  const vendors = useMemo(() => [...new Set(d.expenses.map(e => e.vendor).filter(Boolean))].sort(), [d.expenses.length]);
  const setFilter = (k, v) => { setFilters(f => ({ ...f, [k]: v })); if (k === 'from' || k === 'to') setPeriod(''); };
  const choosePeriod = p => { const [from, to] = rangeFor(p); setPeriod(p); setFilters(f => ({ ...f, from, to })); };
  const activeCount = ['category', 'stage', 'vendor', 'paymentMethod'].filter(k => filters[k]).length;

  const ql = q.trim().toLowerCase();
  const list = d.expenses.filter(e =>
    (!filters.from || e.date >= filters.from) && (!filters.to || e.date <= filters.to) &&
    (!filters.category || e.category === filters.category) && (!filters.stage || e.stage === filters.stage) &&
    (!filters.vendor || e.vendor === filters.vendor) && (!filters.paymentMethod || e.paymentMethod === filters.paymentMethod) &&
    (!ql || `${e.note} ${e.vendor} ${e.category} ${e.stage}`.toLowerCase().includes(ql))
  ).sort(byNewest);

  const groups = [];
  for (const e of list) {
    const k = e.date.slice(0, 7);
    if (groups.at(-1)?.month !== k) groups.push({ month: k, items: [] });
    groups.at(-1).items.push(e);
  }

  const exportCsv = () => {
    const cell = v => {
      let s = String(v ?? '');
      if (/^[=+\-@]/.test(s) && isNaN(Number(s))) s = "'" + s; // stop spreadsheets running it as a formula
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const head = ['Date', 'Category', 'Stage', 'Vendor', 'Quantity', 'Unit', 'Rate', 'Amount', 'Payment method', 'Note'];
    const rows = list.map(e => [e.date, e.category, e.stage, e.vendor, e.quantity, e.unit, e.rate, e.amount, e.paymentMethod, e.note]);
    download(`house-expenses-${todayStr()}.csv`, '﻿' + [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  };

  return (
    <div className="expenses">
      <div className="toolbar">
        <div className="search">
          <Search size={17} />
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search vendor, note, category…" />
        </div>
        <div className="segmented scroll">
          {PERIODS.map(([k, label]) => <button key={k} className={period === k ? 'active' : ''} onClick={() => choosePeriod(k)}>{label}</button>)}
        </div>
        <button className={`btn ${panel || activeCount ? 'selected' : ''}`} onClick={() => setPanel(p => !p)}>
          <SlidersHorizontal size={16} /> Filters{activeCount > 0 && <span className="count">{activeCount}</span>}
        </button>
      </div>

      {panel && (
        <div className="card filters">
          <Field label="From"><input type="date" value={filters.from} onChange={e => setFilter('from', e.target.value)} /></Field>
          <Field label="To"><input type="date" value={filters.to} onChange={e => setFilter('to', e.target.value)} /></Field>
          <Field label="Category"><Select value={filters.category} onChange={v => setFilter('category', v)} options={d.categories} blank="All" /></Field>
          <Field label="Stage"><Select value={filters.stage} onChange={v => setFilter('stage', v)} options={d.stages} blank="All" /></Field>
          <Field label="Vendor"><Select value={filters.vendor} onChange={v => setFilter('vendor', v)} options={vendors} blank="All" /></Field>
          <Field label="Payment"><Select value={filters.paymentMethod} onChange={v => setFilter('paymentMethod', v)} options={d.paymentMethods} blank="All" /></Field>
          <button className="btn ghost" onClick={() => { setFilters(NO_FILTERS); setPeriod('all'); setQ(''); }}><X size={15} /> Clear all</button>
        </div>
      )}

      <div className="list-summary">
        <span>{plural(list.length, 'expense')} · <b>{fmt(sum(list))}</b></span>
        <button className="btn sm" onClick={exportCsv} disabled={!list.length}><Download size={15} /> Export CSV</button>
      </div>

      {groups.length ? groups.map(g => (
        <section key={g.month} className="month">
          <header><h3>{monthLabel(g.month)}</h3><span>{fmt(sum(g.items))}</span></header>
          <div className="card flush rows">{g.items.map(e => <ExpenseRow key={e.id} e={e} />)}</div>
        </section>
      )) : d.expenses.length
        ? <Empty icon={Search} title="Nothing matches these filters" />
        : <Empty icon={Receipt} title="No expenses yet"><button className="btn primary" onClick={() => navigate('add')}>Add your first expense</button></Empty>}
    </div>
  );
}
