import { ArrowUpRight, ArrowDownRight, Receipt, ChevronRight } from 'lucide-react';
import Store from '../lib/store.js';
import { fmt, fmt0, fmtShort, sum, monthKey, monthShort, daysAgo, byNewest, groupTotals, plural } from '../lib/format.js';
import { Card, CategoryIcon, Empty, useApp } from './ui.jsx';
import ExpenseRow from './ExpenseRow.jsx';

export default function Home() {
  const { navigate } = useApp();
  const d = Store.data;
  const ex = d.expenses;
  const total = sum(ex);
  const thisM = sum(ex.filter(e => e.date.startsWith(monthKey(0))));
  const lastM = sum(ex.filter(e => e.date.startsWith(monthKey(-1))));
  const week = sum(ex.filter(e => e.date >= daysAgo(6)));
  const first = ex.reduce((a, e) => (!a || e.date < a ? e.date : a), '');
  const pct = lastM > 0 ? Math.round(((thisM - lastM) / lastM) * 100) : null;

  const counts = {};
  ex.forEach(e => (counts[e.category] = (counts[e.category] || 0) + 1));
  const quick = [...new Set([...Object.keys(counts).sort((a, b) => counts[b] - counts[a]), ...d.categories])].slice(0, 8);
  const recent = [...ex].sort(byNewest).slice(0, 6);
  const cats = groupTotals(ex, 'category').slice(0, 6);
  const max = cats[0]?.value || 1;
  const trend = [-5, -4, -3, -2, -1, 0].map(o => { const k = monthKey(o); return { k, v: sum(ex.filter(e => e.date.startsWith(k))) }; });
  const trendMax = Math.max(...trend.map(t => t.v), 1);

  return (
    <div className="home-grid">
      <section className="hero">
        <p className="eyebrow">Total invested in the house</p>
        <div className="hero-value">{fmt0(total)}</div>
        <p className="hero-sub">
          {ex.length
            ? <>{total >= 1e5 && <b>{fmtShort(total)}</b>} {plural(ex.length, 'expense')} since {new Date(first + 'T00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</>
            : 'Record your first expense to begin'}
        </p>
        <div className="hero-stats">
          <div>
            <span>This month</span>
            <b>{fmtShort(thisM)}</b>
            {pct != null && (
              <em className={pct > 0 ? 'up' : 'down'}>
                {pct > 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{Math.abs(pct)}% vs last month
              </em>
            )}
          </div>
          <div><span>Last month</span><b>{fmtShort(lastM)}</b></div>
          <div><span>Last 7 days</span><b>{fmtShort(week)}</b></div>
        </div>
        {ex.length > 0 && (
          <div className="hero-spark" aria-label="Spend over the last six months">
            {trend.map((t, i) => (
              <div key={t.k} className={i === 5 ? 'now' : ''} title={`${monthShort(t.k)}: ${fmt(t.v)}`}>
                <span style={{ height: Math.max(3, Math.round((t.v / trendMax) * 34)) }} />
                <small>{monthShort(t.k).split(' ')[0]}</small>
              </div>
            ))}
          </div>
        )}
      </section>

      <Card title="Quick add" className="area-quick">
        <div className="quick-grid">
          {quick.map(c => (
            <button key={c} className="quick" onClick={() => { sessionStorage.setItem('hx.quick', c); navigate('add'); }}>
              <CategoryIcon category={c} />
              <span>{c}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card title="Recent activity" className="area-recent flush"
        action={ex.length > 0 && <button className="link" onClick={() => navigate('list')}>View all <ChevronRight size={14} /></button>}>
        {recent.length
          ? <div className="rows">{recent.map(e => <ExpenseRow key={e.id} e={e} />)}</div>
          : <Empty icon={Receipt} title="No expenses yet"><button className="btn primary" onClick={() => navigate('add')}>Add your first expense</button></Empty>}
      </Card>

      <Card title="Where the money went" className="area-cats"
        action={ex.length > 0 && <button className="link" onClick={() => navigate('summary')}>Insights <ChevronRight size={14} /></button>}>
        {cats.length ? (
          <div className="meters">
            {cats.map(c => (
              <div className="meter" key={c.name}>
                <div className="meter-head">
                  <span><CategoryIcon category={c.name} size="sm" /> {c.name}</span>
                  <span><b>{fmtShort(c.value)}</b> <em>{Math.round((c.value / total) * 100)}%</em></span>
                </div>
                <div className="meter-track"><div className="meter-fill" style={{ width: `${(c.value / max) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        ) : <p className="muted small">Spending by category will appear here.</p>}
      </Card>
    </div>
  );
}
