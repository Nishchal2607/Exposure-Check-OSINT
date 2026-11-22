'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiPost } from '../../lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const { ok, body } = await apiPost('/api/login', { password });
    setBusy(false);
    if (ok && body.ok) {
      router.replace('/');
    } else {
      setError(body.error || 'Incorrect password.');
    }
  }

  return (
    <div className="login-body">
      <div className="login-box">
        <div className="login-brand">
          <div className="login-logo">🛡️</div>
          <div><h1>Exposure-Check-OSINT</h1></div>
        </div>
        <p className="login-sub">
          Single-admin sign in. The password is set in <code>ADMIN_PASSWORD</code> inside the
          backend&apos;s <code>.env</code> (install.sh generated it on first boot).
        </p>
        {error && <div className="login-err">{error}</div>}
        <form onSubmit={onSubmit}>
          <label htmlFor="password">Admin password</label>
          <input
            id="password"
            type="password"
            required
            autoFocus
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <p className="login-hint">Self-hosted · keyless sources · no AI · results stay on this server</p>
      </div>
    </div>
  );
}
