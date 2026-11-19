import { useState } from 'react';
import { Pencil, Trash2, Repeat } from 'lucide-react';
import Store from '../lib/store.js';
import { fmt, monthKey, monthShort, toNum } from '../lib/format.js';
import { Card, CategoryIcon, Field, Select, Empty, useApp } from './ui.jsx';

const blank = () => ({
  id: '', name: '', amount: '', category: Store.data.categories[0] || '', stage: '', vendor: '',
  paymentMethod: Store.data.paymentMethods[0] || '', dayOfMonth: 1, startMonth: monthKey(0), endMonth: '', active: true,
});

export default function Recurring() {
  const { toast } = useApp();
  const d = Store.data;
  const [f, setF] = useState(blank);
  const set = patch => setF(p => ({ ...p, ...patch }));

  const save = ev => {
    ev.preventDefault();
    const t = {
      ...f, id: f.id || Store.uid(), name: f.name.trim(), vendor: f.vendor.trim(),
      amount: toNum(f.amount) || 0, dayOfMonth: Math.min(31, Math.max(1, Number(f.dayOfMonth) || 1)),
    };
    const before = d.expenses.length;
    Store.upsertRecurring(t);
    const added = Store.data.expenses.length - before;
    toast(added ? `Saved. Added ${added === 1 ? '1 entry' : `${added} entries`} so far.` : 'Saved');
    setF(blank());
  };

  const remove = t => {
    if (confirm(`Delete recurring "${t.name}"? Expenses already added stay.`)) Store.deleteRecurring(t.id);
  };

  return (
    <div className="recurring-grid">
      <Card title={f.id ? 'Edit recurring expense' : 'New recurring expense'}>
        <p className="muted small">Added automatically each month on the chosen day, such as a watchman's salary, machinery rent, or a loan EMI.</p>
        <form className="stack" onSubmit={save}>
          <Field label="Name"><input value={f.name} onChange={e => set({ name: e.target.value })} required placeholder="e.g. Site watchman" /></Field>
          <div className="grid-2">
            <Field label="Amount (₹)"><input type="number" step="any" min="0" inputMode="decimal" value={f.amount} onChange={e => set({ amount: e.target.value })} required /></Field>
            <Field label="Day of month"><input type="number" min="1" max="31" value={f.dayOfMonth} onChange={e => set({ dayOfMonth: e.target.value })} required /></Field>
          </div>
          <div className="grid-2">
            <Field label="Category"><Select value={f.category} onChange={v => set({ category: v })} options={d.categories} /></Field>
            <Field label="Paid via"><Select value={f.paymentMethod} onChange={v => set({ paymentMethod: v })} options={d.paymentMethods} /></Field>
          </div>
          <div className="grid-2">
            <Field label="Stage"><Select value={f.stage} onChange={v => set({ stage: v })} options={d.stages} blank="—" /></Field>
            <Field label="Vendor"><input value={f.vendor} onChange={e => set({ vendor: e.target.value })} /></Field>
          </div>
          <div className="grid-2">
            <Field label="Starts"><input type="month" value={f.startMonth} onChange={e => set({ startMonth: e.target.value })} required /></Field>
            <Field label="Ends" hint="(optional)"><input type="month" value={f.endMonth} onChange={e => set({ endMonth: e.target.value })} /></Field>
          </div>
          <label className="switch"><input type="checkbox" checked={f.active} onChange={e => set({ active: e.target.checked })} /><span /> Active</label>
          <div className="form-actions">
            <span className="spacer" />
            {f.id && <button type="button" className="btn" onClick={() => setF(blank())}>Cancel</button>}
            <button className="btn primary" type="submit">{f.id ? 'Save changes' : 'Add recurring'}</button>
          </div>
        </form>
      </Card>

      <Card title="Scheduled" className="flush">
        {d.recurring.length ? (
          <div className="rows">
            {d.recurring.map(t => (
              <div key={t.id} className="row static">
                <CategoryIcon category={t.category} />
                <div className="row-main">
                  <div className="row-title">{t.name}{!t.active && <span className="tag muted-tag">Paused</span>}</div>
                  <div className="row-sub">Day {t.dayOfMonth} · from {monthShort(t.startMonth)}{t.endMonth ? ` to ${monthShort(t.endMonth)}` : ''}</div>
                  <div className="row-tags"><span className="tag">{t.category}</span><span className="tag">{t.paymentMethod}</span>{t.vendor && <span className="tag">{t.vendor}</span>}</div>
                </div>
                <div className="row-end"><div className="row-amount">{fmt(t.amount)}</div><div className="row-date">per month</div></div>
                <div className="row-actions always">
                  <button className="icon-btn" aria-label="Edit" onClick={() => { setF({ ...blank(), ...t, amount: String(t.amount), endMonth: t.endMonth || '' }); window.scrollTo(0, 0); }}><Pencil size={15} /></button>
                  <button className="icon-btn danger" aria-label="Delete" onClick={() => remove(t)}><Trash2 size={15} /></button>
                </div>
              </div>
            ))}
          </div>
        ) : <Empty icon={Repeat} title="Nothing scheduled yet" />}
      </Card>
    </div>
  );
}
