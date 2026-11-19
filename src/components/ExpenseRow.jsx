import { useState } from 'react';
import { Pencil, Trash2, Repeat } from 'lucide-react';
import { fmt, num, dateLabel } from '../lib/format.js';
import { CategoryIcon, useApp } from './ui.jsx';

// One expense line. Click opens it for editing; the trash button deletes (with undo).
export default function ExpenseRow({ e, showDate = true }) {
  const { navigate, deleteExpense } = useApp();
  const [confirming, setConfirming] = useState(false);
  const qty = e.quantity != null ? `${num.format(e.quantity)} ${e.unit || ''}${e.rate != null ? ` × ${fmt(e.rate)}` : ''}` : '';
  const sub = [e.vendor && e.category, qty].filter(Boolean).join(' · ');

  return (
    <div className="row" onClick={() => navigate('add', e.id)} role="button" tabIndex={0}
      onKeyDown={ev => ev.key === 'Enter' && navigate('add', e.id)}>
      <CategoryIcon category={e.category} />
      <div className="row-main">
        <div className="row-title">{e.vendor || e.category}{e.recurringId && <Repeat size={12} className="row-badge" />}</div>
        <div className="row-sub">
          {sub || e.note || e.paymentMethod}
        </div>
        <div className="row-tags">
          {e.stage && <span className="tag">{e.stage}</span>}
          <span className="tag">{e.paymentMethod}</span>
          {sub && e.note && <span className="row-note">{e.note}</span>}
        </div>
      </div>
      <div className="row-end">
        <div className="row-amount">{fmt(e.amount)}</div>
        {showDate && <div className="row-date">{dateLabel(e.date)}</div>}
      </div>
      <div className="row-actions" onClick={ev => ev.stopPropagation()}>
        <button className="icon-btn" title="Edit" aria-label="Edit" onClick={() => navigate('add', e.id)}><Pencil size={15} /></button>
        {confirming
          ? <button className="btn danger xs" onClick={() => deleteExpense(e.id)} onBlur={() => setConfirming(false)} autoFocus>Delete?</button>
          : <button className="icon-btn danger" title="Delete" aria-label="Delete" onClick={() => setConfirming(true)}><Trash2 size={15} /></button>}
      </div>
    </div>
  );
}
