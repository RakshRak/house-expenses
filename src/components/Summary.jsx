import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import { ChartPie } from 'lucide-react';
import Store from '../lib/store.js';
import { fmt, fmt0, fmtShort, num, sum, pad, monthKey, monthShort, groupTotals } from '../lib/format.js';
import { Card, Stat, Empty, CategoryIcon } from './ui.jsx';

// Single-series bars in the accent colour: identity comes from the axis label, so no legend is needed.
function Bars({ data, horizontal }) {
  if (!data.length) return <p className="muted small">No data yet.</p>;
  const tooltip = (
    <Tooltip cursor={{ fill: 'var(--hover)' }} formatter={v => [fmt(v), 'Spent']}
      contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, boxShadow: 'var(--shadow-lg)', fontSize: 13 }}
      labelStyle={{ color: 'var(--ink)', fontWeight: 600 }} itemStyle={{ color: 'var(--ink-2)' }} />
  );
  const tick = { fill: 'var(--ink-3)', fontSize: 12 };
  if (horizontal) {
    return (
      <ResponsiveContainer width="100%" height={Math.max(120, data.length * 34 + 30)}>
        <BarChart data={data} layout="vertical" margin={{ left: 0, right: 16, top: 4, bottom: 4 }} barCategoryGap={8}>
          <CartesianGrid horizontal={false} stroke="var(--grid)" />
          <XAxis type="number" tickFormatter={fmtShort} tick={tick} axisLine={false} tickLine={false} tickCount={5} />
          <YAxis type="category" dataKey="name" width={140} tick={{ ...tick, fill: 'var(--ink-2)' }} axisLine={false} tickLine={false} interval={0} />
          {tooltip}
          <Bar dataKey="value" fill="var(--accent)" radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    );
  }
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey="name" tick={tick} axisLine={{ stroke: 'var(--grid)' }} tickLine={false} />
        <YAxis tickFormatter={fmtShort} tick={tick} axisLine={false} tickLine={false} width={64} tickCount={5} />
        {tooltip}
        <Bar dataKey="value" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function Summary() {
  const d = Store.data;
  const ex = d.expenses;
  if (!ex.length) return <Empty icon={ChartPie} title="Insights appear once you add expenses" />;

  const total = sum(ex);
  const thisMonth = monthKey(0);
  const byCat = groupTotals(ex, 'category');

  // Every month from the first expense to now, so quiet months show as gaps.
  const months = [];
  let [y, m] = ex.reduce((a, e) => (e.date < a ? e.date : a), thisMonth).slice(0, 7).split('-').map(Number);
  const last = ex.reduce((a, e) => (e.date.slice(0, 7) > a ? e.date.slice(0, 7) : a), thisMonth);
  while (`${y}-${pad(m)}` <= last) { months.push(`${y}-${pad(m)}`); if (++m > 12) { m = 1; y++; } }
  const elapsed = months.filter(mo => mo <= thisMonth).length || 1;

  const mats = new Map();
  for (const e of ex) {
    if (e.quantity == null || !e.unit) continue;
    const k = `${e.category}|${e.unit}`;
    const cur = mats.get(k) || { category: e.category, unit: e.unit, qty: 0, amount: 0 };
    cur.qty += Number(e.quantity) || 0;
    cur.amount += Number(e.amount) || 0;
    mats.set(k, cur);
  }
  const materials = [...mats.values()].sort((a, b) => b.amount - a.amount);

  return (
    <div className="summary-grid">
      <div className="stats wide">
        <Stat label="Total spent" value={fmtShort(total)} sub={fmt0(total)} />
        <Stat label="This month" value={fmtShort(sum(ex.filter(e => e.date.startsWith(thisMonth))))} />
        <Stat label="Monthly average" value={fmtShort(total / elapsed)} sub={`over ${elapsed} month${elapsed === 1 ? '' : 's'}`} />
        <Stat label="Largest category" value={byCat[0].name} sub={`${fmtShort(byCat[0].value)} · ${Math.round((byCat[0].value / total) * 100)}%`} />
      </div>

      <Card title="Monthly spend" className="wide">
        <Bars data={months.slice(-24).map(mo => ({ name: monthShort(mo), value: sum(ex.filter(e => e.date.startsWith(mo))) }))} />
      </Card>
      <Card title="By category"><Bars data={byCat} horizontal /></Card>
      <Card title="By construction stage"><Bars data={groupTotals(ex, 'stage', d.stages)} horizontal /></Card>
      <Card title="By payment method"><Bars data={groupTotals(ex, 'paymentMethod')} horizontal /></Card>

      <Card title="Materials purchased" className="flush">
        {materials.length ? (
          <table className="table">
            <thead><tr><th>Material</th><th className="num">Quantity</th><th className="num">Spent</th><th className="num">Avg rate</th></tr></thead>
            <tbody>
              {materials.map(r => (
                <tr key={`${r.category}|${r.unit}`}>
                  <td><span className="cell-icon"><CategoryIcon category={r.category} size="sm" /> {r.category}</span></td>
                  <td className="num">{num.format(r.qty)} {r.unit}</td>
                  <td className="num">{fmt0(r.amount)}</td>
                  <td className="num">{r.qty ? `${fmt(r.amount / r.qty)}/${r.unit}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted small pad">Add a quantity and unit to an expense (e.g. 50 bags of cement) to see totals here.</p>}
      </Card>
    </div>
  );
}
