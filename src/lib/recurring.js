// Generates monthly expenses from recurring templates. Generated ids are deterministic
// (rec-<templateId>-<YYYY-MM>) so two devices never create the same entry twice.
const Recurring = (() => {
  const ym = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const pad = n => String(n).padStart(2, '0');

  function generate(data, today = new Date()) {
    const existing = new Set(data.expenses.map(e => e.id));
    const deleted = new Set(data.deletedIds || []);
    const todayStr = `${ym(today)}-${pad(today.getDate())}`;
    const added = [];

    for (const t of data.recurring) {
      if (!t.active || !t.startMonth) continue;
      let [y, m] = t.startMonth.split('-').map(Number);
      while (true) {
        const month = `${y}-${pad(m)}`;
        if (month > ym(today) || (t.endMonth && month > t.endMonth)) break;
        const lastDay = new Date(y, m, 0).getDate();
        const date = `${month}-${pad(Math.min(t.dayOfMonth || 1, lastDay))}`;
        const id = `rec-${t.id}-${month}`;
        if (date <= todayStr && !existing.has(id) && !deleted.has(id)) {
          added.push({
            id, date,
            category: t.category, stage: t.stage || '', vendor: t.vendor || '',
            quantity: null, unit: '', rate: null, amount: Number(t.amount) || 0,
            paymentMethod: t.paymentMethod, note: t.name, recurringId: t.id,
            updatedAt: Date.now(),
          });
        }
        if (++m > 12) { m = 1; y++; }
      }
    }
    data.expenses.push(...added);
    return added.length;
  }

  return { generate };
})();

export default Recurring;
