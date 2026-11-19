import { useState } from 'react';
import { Eye, EyeOff, Lock, ChevronRight } from 'lucide-react';
import { Field } from './ui.jsx';

export default function Unlock({ error, onUnlock }) {
  const [token, setToken] = useState('');
  const [owner, setOwner] = useState('RakshRak');
  const [repo, setRepo] = useState('house-expenses-data');
  const [show, setShow] = useState(false);

  const submit = e => {
    e.preventDefault();
    onUnlock({ owner: owner.trim(), repo: repo.trim(), token: token.trim(), path: 'data.json' });
  };

  return (
    <div className="unlock">
      <div className="unlock-art" aria-hidden="true">
        <div className="unlock-art-inner">
          <p className="eyebrow">House Ledger</p>
          <h2>Every bag of cement,<br />every rupee, in one place.</h2>
          <p>Private to you. Stored in your own GitHub repository.</p>
        </div>
      </div>
      <form className="unlock-card" onSubmit={submit}>
        <img src="icon.svg" alt="" width="52" height="52" className="unlock-logo" />
        <h1>Welcome back</h1>
        <p className="muted">Unlock with your GitHub access token.</p>

        <Field label="Access token">
          <div className="input-group">
            <input type={show ? 'text' : 'password'} value={token} onChange={e => setToken(e.target.value)}
              required placeholder="github_pat_…" autoComplete="current-password" spellCheck="false" autoFocus />
            <button type="button" className="icon-btn" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide token' : 'Show token'}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </Field>

        <details className="disclosure">
          <summary>Repository <ChevronRight size={14} /></summary>
          <div className="grid-2">
            <Field label="GitHub username"><input value={owner} onChange={e => setOwner(e.target.value)} required /></Field>
            <Field label="Data repo"><input value={repo} onChange={e => setRepo(e.target.value)} required /></Field>
          </div>
        </details>

        {error && <p className="form-error">{error}</p>}
        <button className="btn primary block lg" type="submit"><Lock size={16} /> Unlock</button>

        <details className="disclosure help">
          <summary>How do I get a token? <ChevronRight size={14} /></summary>
          <ol>
            <li><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">Create a fine-grained token</a> on GitHub.</li>
            <li>Repository access: <b>Only select repositories</b> → <code>house-expenses-data</code>.</li>
            <li>Permissions → Repository → <b>Contents: Read and write</b>.</li>
            <li>Generate, copy and paste it above. It is kept only in this browser.</li>
          </ol>
        </details>
      </form>
    </div>
  );
}
