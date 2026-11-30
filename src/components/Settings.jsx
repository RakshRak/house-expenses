import { useState } from 'react';
import { Download, Upload, Lock, X, Plus } from 'lucide-react';
import Store from '../lib/store.js';
import { todayStr, download } from '../lib/format.js';
import { Card, ThemeSwitch, useApp } from './ui.jsx';

const LISTS = [['categories', 'Categories'], ['stages', 'Construction stages'], ['paymentMethods', 'Payment methods'],
  ['units', 'Units'], ['vendors', 'Saved vendors']];

// Editable list of tags: remove with ×, add with the input.
function ListEditor({ k, label }) {
  const { toast } = useApp();
  const items = Store.data[k];
  const [value, setValue] = useState('');
  const add = e => {
    e.preventDefault();
    const v = value.trim();
    if (!v) return;
    if (items.includes(v)) return toast(`"${v}" is already in the list`);
    Store.setList(k, [...items, v]);
    setValue('');
  };
  const remove = v => {
    if (k !== 'vendors' && items.length === 1) return toast('Keep at least one item');
    Store.setList(k, items.filter(i => i !== v));
  };
  return (
    <Card title={label}>
      <div className="chips">
        {items.map(i => <span key={i} className="chip">{i}<button onClick={() => remove(i)} aria-label={`Remove ${i}`}><X size={13} /></button></span>)}
        {!items.length && <span className="muted small">None yet</span>}
      </div>
      <form className="chip-add" onSubmit={add}>
        <input value={value} onChange={e => setValue(e.target.value)} placeholder={`Add to ${label.toLowerCase()}…`} />
        <button className="btn sm" type="submit"><Plus size={15} /> Add</button>
      </form>
    </Card>
  );
}

export default function Settings() {
  const { toast, lock } = useApp();
  const cfg = Store.getConfig();

  const restore = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.expenses)) throw new Error('Not a backup file');
      if (!confirm(`Replace all current data with this backup (${data.expenses.length} expenses)?`)) return;
      Store.replaceAll(data);
      toast('Backup restored');
    } catch (err) {
      alert(`Couldn't restore: ${err.message}`);
    }
  };

  return (
    <div className="settings-grid">
      {LISTS.map(([k, label]) => <ListEditor key={k} k={k} label={label} />)}
      <Card title="Appearance">
        <p className="muted small">Light, dark, or match this device's setting.</p>
        <ThemeSwitch />
      </Card>
      <Card title="Backup">
        <p className="muted small">Download everything as a JSON file, or restore from one.</p>
        <div className="form-actions">
          <button className="btn" onClick={() => download(`house-expenses-backup-${todayStr()}.json`, JSON.stringify(Store.data, null, 2), 'application/json')}>
            <Download size={16} /> Download backup
          </button>
          <label className="btn"><Upload size={16} /> Restore<input type="file" accept="application/json,.json" hidden onChange={restore} /></label>
        </div>
      </Card>
      <Card title="This device">
        <p className="muted small">Connected to <b>{cfg?.owner}/{cfg?.repo}</b>. Locking removes the token and cached data from this browser.</p>
        <button className="btn danger-ghost" onClick={() => {
          if (Store.isDirty && !confirm("Some changes haven't synced to GitHub yet and will be lost. Lock anyway?")) return;
          lock();
        }}><Lock size={16} /> Lock this device</button>
      </Card>
    </div>
  );
}
