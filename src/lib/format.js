export const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const num = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export const fmt = n => inr.format(n || 0);
export const fmt0 = n => inr0.format(n || 0);
// ₹12.4 L / ₹1.05 Cr for headline numbers.
export const fmtShort = n => {
  const a = Math.abs(n || 0);
  if (a >= 1e7) return `₹${num.format(+(n / 1e7).toFixed(2))} Cr`;
  if (a >= 1e5) return `₹${num.format(+(n / 1e5).toFixed(2))} L`;
  return fmt0(n);
};

export const pad = n => String(n).padStart(2, '0');
export const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => isoDate(new Date());
export const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return isoDate(d); };
export const monthKey = (offset = 0) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + offset); return isoDate(d).slice(0, 7); };
export const lastDayOf = ym => { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(new Date(y, m, 0).getDate())}`; };
const ymDate = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1); };
export const monthLabel = ym => ymDate(ym).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
export const monthShort = ym => ymDate(ym).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
export const dateLabel = d => {
  if (d === todayStr()) return 'Today';
  if (d === daysAgo(1)) return 'Yesterday';
  return new Date(d + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const toNum = v => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
export const round2 = n => Math.round(n * 100) / 100;
export const sum = arr => arr.reduce((s, e) => s + (Number(e.amount) || 0), 0);
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const byNewest = (a, b) => b.date.localeCompare(a.date) || (b.updatedAt || 0) - (a.updatedAt || 0);

// Totals per field value, largest first (or in the given list order).
export function groupTotals(expenses, key, order) {
  const m = new Map();
  for (const e of expenses) {
    const k = e[key] || 'Not set';
    m.set(k, (m.get(k) || 0) + (Number(e.amount) || 0));
  }
  const entries = [...m].map(([name, value]) => ({ name, value }));
  if (order) entries.sort((a, b) => (order.indexOf(a.name) + 1 || 999) - (order.indexOf(b.name) + 1 || 999));
  else entries.sort((a, b) => b.value - a.value);
  return entries;
}

export function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
