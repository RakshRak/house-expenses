import { useState } from 'react';
import {
  BarChart, Bar, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer,
} from 'recharts';
import { ChartPie, ArrowUpRight, ArrowDownRight, Sparkles } from 'lucide-react';
import Store from '../lib/store.js';
import {
  fmt, fmt0, fmtShort, num, sum, pad, monthKey, monthShort, monthLabel, groupTotals, dateLabel,
} from '../lib/format.js';
import { Card, Stat, Empty, CategoryIcon } from './ui.jsx';

// Categorical slots, validated (CVD + normal-vision + contrast) against both surfaces.
// Colours are assigned by all-time rank so a category keeps its colour when the period changes.
const SERIES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)'];
const OTHER = 'var(--s-other)';

const PERIODS = [['all', 'All time'], ['year', 'This year'], ['6m', '6 months'], ['3m', '3 months'], ['month', 'This month']];

function periodStart(p) {
  if (p === 'year') return `${new Date().getFullYear()}-01-01`;
  if (p === '6m') return `${monthKey(-5)}-01`;
  if (p === '3m') return `${monthKey(-2)}-01`;
  if (p === 'month') return `${monthKey(0)}-01`;
  return '';
}
// The same-length window just before the period, for "vs previous" deltas.
function previousRange(p) {
  const shift = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  if (p === 'month') return [`${monthKey(-1)}-01`, `${monthKey(0)}-01`];
  if (p === '3m') return [`${shift(monthKey(-2), -3)}-01`, `${monthKey(-2)}-01`];
  if (p === '6m') return [`${shift(monthKey(-5), -6)}-01`, `${monthKey(-5)}-01`];
  if (p === 'year') { const y = new Date().getFullYear(); return [`${y - 1}-01-01`, `${y}-01-01`]; }
  return null;
}

const tooltipStyle = {
  contentStyle: { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, boxShadow: 'var(--shadow-lg)', fontSize: 13, padding: '8px 12px' },
  labelStyle: { color: 'var(--ink)', fontWeight: 600, marginBottom: 4 },
  itemStyle: { color: 'var(--ink-2)', padding: 0 },
};
const tick = { fill: 'var(--ink-3)', fontSize: 12 };

function Delta({ now, before }) {
  if (!before) return null;
  const pct = Math.round(((now - before) / before) * 100);
  const Icon = pct >= 0 ? ArrowUpRight : ArrowDownRight;
  return <span className={`delta ${pct >= 0 ? 'up' : 'down'}`}><Icon size={13} />{Math.abs(pct)}% vs previous</span>;
}

function Legend({ items }) {
  return (
    <div className="legend">
      {items.map(i => (
        <span key={i.name} className="legend-item">
          <i style={{ background: i.color }} />{i.name}{i.value != null && <b>{fmtShort(i.value)}</b>}
        </span>
      ))}
    </div>
  );
}

// Tiny single-series line for price trends.
function Sparkline({ values }) {
  if (values.length < 2) return <span className="muted small">—</span>;
  const w = 88, h = 26, min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 6) + 3, h - 3 - ((v - min) / span) * (h - 6)]);
  return (
    <svg width={w} height={h} className="spark" aria-hidden="true">
      <polyline points={pts.map(p => p.join(',')).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={pts.at(-1)[0]} cy={pts.at(-1)[1]} r="3" fill="var(--accent)" stroke="var(--surface)" strokeWidth="1.5" />
    </svg>
  );
}

function HBars({ data, total }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(120, data.length * 36 + 24)}>
      <BarChart data={data} layout="vertical" margin={{ left: 0, right: 56, top: 0, bottom: 0 }} barCategoryGap={9}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="name" width={150} tick={{ ...tick, fill: 'var(--ink-2)', fontSize: 13 }} axisLine={false} tickLine={false} interval={0} />
        <Tooltip cursor={{ fill: 'var(--hover)' }} formatter={v => [`${fmt(v)} · ${Math.round((v / total) * 100)}%`, 'Spent']} {...tooltipStyle} />
        <Bar dataKey="value" fill="var(--accent)" radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false}
          label={{ position: 'right', fill: 'var(--ink-2)', fontSize: 12, formatter: v => fmtShort(v) }} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function Summary() {
  const d = Store.data;
  const [period, setPeriod] = useState('all');
  const all = d.expenses;
  if (!all.length) return <Empty icon={ChartPie} title="Insights appear once you add expenses" />;

  const start = periodStart(period);
  const ex = all.filter(e => !start || e.date >= start);
  const prev = previousRange(period);
  const prevTotal = prev ? sum(all.filter(e => e.date >= prev[0] && e.date < prev[1])) : 0;
  const total = sum(ex);
  const thisMonth = monthKey(0);

  // Stable colour slots from all-time ranks.
  const catRank = groupTotals(all, 'category').map(c => c.name);
  const topCats = catRank.slice(0, SERIES.length);
  const pmRank = groupTotals(all, 'paymentMethod').map(c => c.name);
  const topPms = pmRank.slice(0, SERIES.length);

  // Months covered by the period (gaps show as empty months).
  const months = [];
  if (ex.length) {
    const first = start ? start.slice(0, 7) : ex.reduce((a, e) => (e.date < a ? e.date : a), thisMonth).slice(0, 7);
    const last = ex.reduce((a, e) => (e.date.slice(0, 7) > a ? e.date.slice(0, 7) : a), thisMonth);
    let [y, m] = first.split('-').map(Number);
    while (`${y}-${pad(m)}` <= last) { months.push(`${y}-${pad(m)}`); if (++m > 12) { m = 1; y++; } }
  }
  const elapsed = months.filter(mo => mo <= thisMonth).length || 1;

  const monthly = months.slice(-24).map(mo => {
    const row = { name: monthShort(mo), month: mo, Other: 0 };
    topCats.forEach(c => (row[c] = 0));
    for (const e of ex) {
      if (!e.date.startsWith(mo)) continue;
      const k = topCats.includes(e.category) ? e.category : 'Other';
      row[k] += Number(e.amount) || 0;
    }
    return row;
  });
  const hasOther = monthly.some(r => r.Other > 0);
  const stackKeys = [...topCats.filter(c => monthly.some(r => r[c] > 0)), ...(hasOther ? ['Other'] : [])];
  const colorOf = k => (k === 'Other' ? OTHER : SERIES[topCats.indexOf(k)]);

  // Running total by day.
  const daily = new Map();
  for (const e of [...ex].sort((a, b) => a.date.localeCompare(b.date))) daily.set(e.date, (daily.get(e.date) || 0) + (Number(e.amount) || 0));
  let running = 0;
  const cumulative = [...daily].map(([date, v]) => ({ date, value: (running += v) }));

  const byCat = groupTotals(ex, 'category');
  const byPm = groupTotals(ex, 'paymentMethod');
  const pmSegments = [
    ...topPms.map((p, i) => ({ name: p, value: byPm.find(x => x.name === p)?.value || 0, color: SERIES[i] })).filter(s => s.value > 0),
    ...(() => { const v = byPm.filter(x => !topPms.includes(x.name)).reduce((s, x) => s + x.value, 0); return v ? [{ name: 'Other', value: v, color: OTHER }] : []; })(),
  ];

  // Stages in list order, with the date span each was active.
  const stages = groupTotals(ex.filter(e => e.stage), 'stage', d.stages).map(s => {
    const dates = ex.filter(e => e.stage === s.name).map(e => e.date).sort();
    return { ...s, from: dates[0], to: dates.at(-1), count: dates.length };
  });
  const stageMax = Math.max(...stages.map(s => s.value), 1);

  // Material price tracking per category + unit.
  const mats = new Map();
  for (const e of [...ex].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!e.quantity || !e.unit) continue;
    const k = `${e.category}|${e.unit}`;
    const cur = mats.get(k) || { category: e.category, unit: e.unit, qty: 0, amount: 0, rates: [] };
    cur.qty += Number(e.quantity) || 0;
    cur.amount += Number(e.amount) || 0;
    cur.rates.push(e.rate != null ? Number(e.rate) : Number(e.amount) / Number(e.quantity));
    mats.set(k, cur);
  }
  const materials = [...mats.values()].sort((a, b) => b.amount - a.amount);

  const biggest = ex.reduce((a, e) => (!a || e.amount > a.amount ? e : a), null);
  const vendors = groupTotals(ex.filter(e => e.vendor), 'vendor');
  const busiest = monthly.reduce((a, r) => {
    const v = stackKeys.reduce((s, k) => s + r[k], 0);
    return v > (a?.v || 0) ? { name: r.month, v } : a;
  }, null);

  // Plain-language highlights.
  const highlights = [];
  if (byCat[0]) highlights.push(<><b>{byCat[0].name}</b> is the largest cost: {fmtShort(byCat[0].value)}, or {Math.round((byCat[0].value / total) * 100)}% of spending.</>);
  if (busiest && months.length > 1) highlights.push(<><b>{monthLabel(busiest.name)}</b> was the busiest month at {fmtShort(busiest.v)}.</>);
  const cash = byPm.find(p => /cash/i.test(p.name));
  if (cash) highlights.push(<>{fmtShort(cash.value)} ({Math.round((cash.value / total) * 100)}%) was paid in <b>cash</b>. Keep those receipts safe.</>);
  const moved = materials.filter(m => m.rates.length > 1).map(m => ({ ...m, change: (m.rates.at(-1) - m.rates[0]) / m.rates[0] }))
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))[0];
  if (moved && Math.abs(moved.change) >= 0.01) {
    highlights.push(<><b>{moved.category}</b> price {moved.change > 0 ? 'rose' : 'fell'} {Math.abs(Math.round(moved.change * 100))}%: from {fmt(moved.rates[0])} to {fmt(moved.rates.at(-1))} per {moved.unit}.</>);
  }
  if (vendors[0]) highlights.push(<>Most paid to <b>{vendors[0].name}</b>: {fmtShort(vendors[0].value)}.</>);
  const latestStage = [...stages].sort((a, b) => b.to.localeCompare(a.to))[0];
  if (latestStage) highlights.push(<>Current stage looks like <b>{latestStage.name}</b>, with {fmtShort(latestStage.value)} spent so far.</>);

  return (
    <div className="insights">
      <div className="segmented scroll period-bar">
        {PERIODS.map(([k, label]) => <button key={k} className={period === k ? 'active' : ''} onClick={() => setPeriod(k)}>{label}</button>)}
      </div>

      {!ex.length ? <Empty icon={ChartPie} title="No expenses in this period" /> : (
        <div className="summary-grid">
          <div className="stats wide">
            <Stat label="Spent" value={fmtShort(total)} sub={prev ? <Delta now={total} before={prevTotal} /> : fmt0(total)} />
            <Stat label="Monthly average" value={fmtShort(total / elapsed)} sub={`over ${elapsed} month${elapsed === 1 ? '' : 's'}`} />
            <Stat label="Biggest expense" value={fmtShort(biggest.amount)} sub={`${biggest.vendor || biggest.category} · ${dateLabel(biggest.date)}`} />
            <Stat label="Top vendor" value={vendors[0] ? vendors[0].name : '—'} sub={vendors[0] ? fmtShort(vendors[0].value) : 'No vendors yet'} />
          </div>

          <Card title="Highlights" className="wide highlights" action={<Sparkles size={16} className="gold" />}>
            <ul>{highlights.map((h, i) => <li key={i}>{h}</li>)}</ul>
          </Card>

          <Card title="Total invested over time" className="wide">
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={cumulative} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="cum" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="var(--accent)" stopOpacity={0.22} />
                    <stop offset="1" stopColor="var(--accent)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--grid)" />
                <XAxis dataKey="date" tick={tick} axisLine={{ stroke: 'var(--grid)' }} tickLine={false} minTickGap={40}
                  tickFormatter={v => new Date(v + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} />
                <YAxis tickFormatter={fmtShort} tick={tick} axisLine={false} tickLine={false} width={64} tickCount={5} />
                <Tooltip cursor={{ stroke: 'var(--ink-3)', strokeDasharray: '3 3' }} formatter={v => [fmt(v), 'Total so far']}
                  labelFormatter={v => dateLabel(v)} {...tooltipStyle} />
                <Area type="monotone" dataKey="value" stroke="var(--accent)" strokeWidth={2} fill="url(#cum)" isAnimationActive={false}
                  activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          <Card title="Monthly spend by category" className="wide">
            <Legend items={stackKeys.map(k => ({ name: k, color: colorOf(k), value: monthly.reduce((s, r) => s + r[k], 0) }))} />
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={monthly} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--grid)" />
                <XAxis dataKey="name" tick={tick} axisLine={{ stroke: 'var(--grid)' }} tickLine={false} />
                <YAxis tickFormatter={fmtShort} tick={tick} axisLine={false} tickLine={false} width={64} tickCount={5} />
                <Tooltip cursor={{ fill: 'var(--hover)' }} formatter={(v, n) => [fmt(v), n]} {...tooltipStyle}
                  itemSorter={i => -i.value} />
                {stackKeys.map((k, i) => (
                  <Bar key={k} dataKey={k} stackId="m" fill={colorOf(k)} stroke="var(--surface)" strokeWidth={1.5} maxBarSize={40}
                    radius={i === stackKeys.length - 1 ? [4, 4, 0, 0] : 0} isAnimationActive={false} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card title="By category"><HBars data={byCat} total={total} /></Card>

          <Card title="Payment mix">
            <div className="mix-bar" role="img" aria-label="Share by payment method">
              {pmSegments.map(s => <span key={s.name} style={{ flexGrow: s.value, background: s.color }} title={`${s.name}: ${fmt(s.value)}`} />)}
            </div>
            <table className="table compact">
              <tbody>
                {pmSegments.map(s => (
                  <tr key={s.name}>
                    <td><span className="swatch" style={{ background: s.color }} />{s.name}</td>
                    <td className="num">{fmt0(s.value)}</td>
                    <td className="num muted">{Math.round((s.value / total) * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <Card title="Construction stages" className="wide">
            {stages.length ? (
              <div className="stages">
                {stages.map(s => (
                  <div key={s.name} className="stage">
                    <div className="stage-name"><b>{s.name}</b><span>{dateLabel(s.from)}{s.to !== s.from && ` – ${dateLabel(s.to)}`} · {s.count} item{s.count === 1 ? '' : 's'}</span></div>
                    <div className="meter-track"><div className="meter-fill" style={{ width: `${(s.value / stageMax) * 100}%` }} /></div>
                    <div className="stage-value">{fmtShort(s.value)}<em>{Math.round((s.value / total) * 100)}%</em></div>
                  </div>
                ))}
              </div>
            ) : <p className="muted small">Pick a construction stage when adding expenses to see costs per stage.</p>}
          </Card>

          <Card title="Material prices" className="wide flush">
            {materials.length ? (
              <div className="table-scroll">
                <table className="table">
                  <thead><tr><th>Material</th><th className="num">Bought</th><th className="num">Spent</th><th className="num">Avg rate</th><th className="num">Latest</th><th className="num">Range</th><th>Trend</th></tr></thead>
                  <tbody>
                    {materials.map(r => {
                      const first = r.rates[0], latest = r.rates.at(-1), ch = first ? (latest - first) / first : 0;
                      return (
                        <tr key={`${r.category}|${r.unit}`}>
                          <td><span className="cell-icon"><CategoryIcon category={r.category} size="sm" /> {r.category}</span></td>
                          <td className="num">{num.format(r.qty)} {r.unit}</td>
                          <td className="num">{fmt0(r.amount)}</td>
                          <td className="num">{fmt(r.amount / r.qty)}</td>
                          <td className="num">{fmt(latest)}{Math.abs(ch) >= 0.01 && <span className={`delta ${ch > 0 ? 'up' : 'down'}`}> {ch > 0 ? '▲' : '▼'}{Math.abs(Math.round(ch * 100))}%</span>}</td>
                          <td className="num muted">{fmt(Math.min(...r.rates))} – {fmt(Math.max(...r.rates))}</td>
                          <td><Sparkline values={r.rates} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : <p className="muted small pad">Add a quantity and unit to an expense (e.g. 50 bags of cement) to track material prices.</p>}
          </Card>
        </div>
      )}
    </div>
  );
}
