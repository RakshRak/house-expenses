import { useState } from 'react';
import { Search, Store as StoreIcon, ChevronDown } from 'lucide-react';
import Store from '../lib/store.js';
import { fmt0, sum, dateLabel, byNewest, plural } from '../lib/format.js';
import { CategoryIcon, Empty } from './ui.jsx';
import ExpenseRow from './ExpenseRow.jsx';

export default function Vendors() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const groups = new Map();
  for (const e of Store.data.expenses) {
    const k = e.vendor || 'No vendor';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  const ql = q.trim().toLowerCase();
  const rows = [...groups]
    .filter(([v]) => !ql || v.toLowerCase().includes(ql))
    .map(([v, items]) => ({ v, items: items.sort(byNewest), total: sum(items) }))
    .sort((a, b) => b.total - a.total);
  const grand = rows.reduce((s, r) => s + r.total, 0) || 1;

  return (
    <div className="vendors">
      <div className="toolbar">
        <div className="search"><Search size={17} /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search vendors…" /></div>
      </div>
      {rows.length ? (
        <div className="card flush">
          {rows.map(r => (
            <div key={r.v} className={`vendor ${open === r.v ? 'open' : ''}`}>
              <button className="vendor-head" onClick={() => setOpen(o => (o === r.v ? null : r.v))}>
                <CategoryIcon category={r.items[0].category} />
                <div className="row-main">
                  <div className="row-title">{r.v}</div>
                  <div className="row-sub">{plural(r.items.length, 'payment')} · last {dateLabel(r.items[0].date)}</div>
                  <div className="vendor-bar"><span style={{ width: `${(r.total / grand) * 100}%` }} /></div>
                </div>
                <div className="row-end"><div className="row-amount">{fmt0(r.total)}</div></div>
                <ChevronDown size={18} className="chev" />
              </button>
              {open === r.v && <div className="rows nested">{r.items.map(e => <ExpenseRow key={e.id} e={e} />)}</div>}
            </div>
          ))}
        </div>
      ) : <Empty icon={StoreIcon} title={q ? 'No vendors match' : 'Vendors you pay will appear here'} />}
    </div>
  );
}
