import { useEffect, useMemo, useRef, useState } from 'react';
import { Trash2, Check } from 'lucide-react';
import Store from '../lib/store.js';
import { fmt, fmtShort, num, todayStr, daysAgo, toNum, round2 } from '../lib/format.js';
import { Card, CategoryIcon, Field, Select, Empty, useApp } from './ui.jsx';

const blank = () => {
  const lastPm = localStorage.getItem('hx.lastPayment');
  const quick = sessionStorage.getItem('hx.quick');
  return {
    date: todayStr(), category: quick || '', stage: localStorage.getItem('hx.lastStage') || '', vendor: '',
    quantity: '', unit: '', rate: '', amount: '',
    paymentMethod: lastPm && Store.data.paymentMethods.includes(lastPm) ? lastPm : Store.data.paymentMethods[0] || '',
    note: '',
  };
};

export default function AddExpense({ id }) {
  const { navigate, toast, deleteExpense } = useApp();
  const d = Store.data;
  const existing = id ? d.expenses.find(e => e.id === id) : null;
  const [f, setF] = useState(() => existing
    ? { ...existing, quantity: existing.quantity ?? '', rate: existing.rate ?? '', amount: existing.amount ?? '', unit: existing.unit || '', stage: existing.stage || '', vendor: existing.vendor || '', note: existing.note || '' }
    : blank());
  const [error, setError] = useState('');
  const amountRef = useRef();
  // Quick-add category is a one-shot hand-off from the Home page.
  useEffect(() => sessionStorage.removeItem('hx.quick'), []);

  const vendors = useMemo(() => [...new Set([...d.vendors, ...d.expenses.map(e => e.vendor).filter(Boolean)])].sort(), [d]);
  const categories = f.category && !d.categories.includes(f.category) ? [...d.categories, f.category] : d.categories;
  const payments = f.paymentMethod && !d.paymentMethods.includes(f.paymentMethod) ? [...d.paymentMethods, f.paymentMethod] : d.paymentMethods;

  if (id && !existing) return <Empty title="This expense no longer exists"><button className="btn" onClick={() => navigate('list')}>Back to expenses</button></Empty>;

  const set = patch => setF(prev => {
    const next = { ...prev, ...patch };
    // Quantity × rate fills in the amount; the amount can still be typed by hand.
    if ('quantity' in patch || 'rate' in patch) {
      const q = toNum(next.quantity), r = toNum(next.rate);
      if (q != null && r != null) next.amount = String(round2(q * r));
    }
    return next;
  });

  const q = toNum(f.quantity), r = toNum(f.rate), a = toNum(f.amount);
  const hint = q != null && r != null ? `${num.format(q)} ${f.unit} × ${fmt(r)} = ${fmt(round2(q * r))}` : a >= 1e5 ? fmtShort(a) : '';

  const save = ev => {
    ev.preventDefault();
    if (!a) return setError('Enter an amount');
    if (!f.category) return setError('Choose a category');
    const e = {
      ...(existing || {}),
      id: existing?.id || Store.uid(),
      date: f.date, category: f.category, stage: f.stage, vendor: f.vendor.trim(),
      quantity: q, unit: f.unit, rate: r, amount: a,
      paymentMethod: f.paymentMethod, note: f.note.trim(),
      recurringId: existing?.recurringId ?? null,
    };
    Store.upsertExpense(e);
    localStorage.setItem('hx.lastStage', e.stage);
    localStorage.setItem('hx.lastPayment', e.paymentMethod);
    toast(existing ? 'Changes saved' : `Saved ${fmt(e.amount)} · ${e.category}`);
    if (!existing && ev.nativeEvent.submitter?.dataset.another) {
      // Keep the date, stage, vendor and payment method: the next entry is usually from the same bill.
      setF(prev => ({ ...prev, category: '', quantity: '', unit: '', rate: '', amount: '', note: '' }));
      setError('');
      amountRef.current?.focus();
      window.scrollTo(0, 0);
      return;
    }
    navigate(existing ? 'list' : 'home');
  };

  return (
    <form className="add-grid" onSubmit={save}>
      <Card className="area-amount amount-card">
        <label className="amount-field">
          <span className="eyebrow">Amount</span>
          <div className="amount-input">
            <span>₹</span>
            <input ref={amountRef} type="number" step="any" min="0" inputMode="decimal" placeholder="0"
              value={f.amount} onChange={e => set({ amount: e.target.value })} autoFocus={!existing}
              style={{ width: `${Math.max(1, String(f.amount).length) + 0.6}ch` }} />
          </div>
          <span className="amount-hint">{hint || ' '}</span>
        </label>
      </Card>

      <Card title="Category" className="area-category">
        <div className="cat-grid">
          {categories.map(c => (
            <button type="button" key={c} className={`cat-chip ${f.category === c ? 'active' : ''}`} onClick={() => set({ category: c })}>
              <CategoryIcon category={c} />
              <span>{c}</span>
              {f.category === c && <Check size={14} className="cat-check" />}
            </button>
          ))}
        </div>
      </Card>

      <Card title="Quantity & rate" action={<span className="muted small">Optional</span>} className="area-qty">
        <div className="grid-3">
          <Field label="Quantity"><input type="number" step="any" min="0" inputMode="decimal" value={f.quantity} onChange={e => set({ quantity: e.target.value })} /></Field>
          <Field label="Unit"><Select value={f.unit} onChange={v => set({ unit: v })} options={d.units} blank="—" /></Field>
          <Field label="Rate (₹)"><input type="number" step="any" min="0" inputMode="decimal" value={f.rate} onChange={e => set({ rate: e.target.value })} /></Field>
        </div>
      </Card>

      <Card title="Details" className="area-details">
        <div className="stack">
          <div className="field">
            <span className="field-label">Paid via</span>
            <div className="segmented">
              {payments.map(p => (
                <button type="button" key={p} className={f.paymentMethod === p ? 'active' : ''} onClick={() => set({ paymentMethod: p })}>{p}</button>
              ))}
            </div>
          </div>
          <Field label="Vendor / paid to">
            <input list="vendor-list" value={f.vendor} onChange={e => set({ vendor: e.target.value })} placeholder="e.g. Sri Ram Cement Traders" autoComplete="off" />
            <datalist id="vendor-list">{vendors.map(v => <option key={v} value={v} />)}</datalist>
          </Field>
          <Field label="Construction stage"><Select value={f.stage} onChange={v => set({ stage: v })} options={d.stages} blank="—" /></Field>
          <div className="field">
            <span className="field-label">Date</span>
            <div className="date-row">
              <div className="segmented">
                <button type="button" className={f.date === todayStr() ? 'active' : ''} onClick={() => set({ date: todayStr() })}>Today</button>
                <button type="button" className={f.date === daysAgo(1) ? 'active' : ''} onClick={() => set({ date: daysAgo(1) })}>Yesterday</button>
              </div>
              <input type="date" value={f.date} onChange={e => set({ date: e.target.value })} required />
            </div>
          </div>
          <Field label="Note"><input value={f.note} onChange={e => set({ note: e.target.value })} placeholder="Brand, bill number, details…" /></Field>
        </div>
      </Card>

      <div className="form-actions area-actions">
        {error && <span className="form-error">{error}</span>}
        {existing && (
          <button type="button" className="btn danger-ghost" onClick={() => { deleteExpense(existing.id); navigate('list'); }}>
            <Trash2 size={16} /> Delete
          </button>
        )}
        <span className="spacer" />
        <button type="button" className="btn" onClick={() => history.back()}>Cancel</button>
        {!existing && <button type="submit" className="btn another" data-another="1">Save &amp; add another</button>}
        <button type="submit" className="btn primary lg">{existing ? 'Save changes' : 'Save expense'}</button>
      </div>
    </form>
  );
}
