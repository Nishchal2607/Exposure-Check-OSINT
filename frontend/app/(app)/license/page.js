'use client';

import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '../../../lib/api';

function fmt(iso) {
  if (!iso) return '\u2014';
  const d = new Date(iso);
  return d.toISOString().slice(0, 16).replace('T', ' ');
}

export default function LicensePage() {
  const [data, setData] = useState(null);
  const [key, setKey] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const { ok, body } = await apiGet('/api/license');
    if (ok && body.ok) setData(body);
  }

  useEffect(() => { load(); }, []);

  async function activate(e) {
    e.preventDefault();
    setStatus(''); setError(''); setBusy(true);
    const { ok, body } = await apiPost('/api/license/activate', { license_key: key });
    setBusy(false);
    if (ok && body.ok) { setStatus(body.message); setKey(''); load(); } else { setError(body.message || 'Could not activate key.'); }
  }

  async function deactivate() {
    setBusy(true);
    const { ok, body } = await apiPost('/api/license/deactivate');
    setBusy(false);
    if (ok && body.ok) { setStatus(body.message); load(); }
  }

  if (!data) {
    return (
      <>
        <h1>License</h1>
        <p style={{ color: 'var(--muted)' }}>Loading…</p>
      </>
    );
  }

  const { row, status: licenseStatus, serverUrl, installId } = data;

  return (
    <>
      <h1>License</h1>
      <p className="sub">
        The Community Edition license is deliberately simple and honest — not DRM. It exists for voluntary
        install tracking and free premium update notifications. It is easy to audit and easy to remove
        (this is open source).
      </p>

      {status && <div className="flash flash-ok">{status}</div>}
      {error && <div className="flash flash-err">{error}</div>}

      <div className="card">
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', marginBottom: 18 }}>
          {licenseStatus === 'licensed' ? (
            <span className="chip chip-green">✔ Activated — update notifications on</span>
          ) : licenseStatus === 'key-revoked' ? (
            <span className="chip chip-amber">Key revoked — checks unaffected</span>
          ) : (
            <span className="chip chip-blue">No key — fully functional, forever</span>
          )}
          <span className="chip chip-gray">install: {installId}</span>
        </div>

        {licenseStatus === 'unlicensed' && (
          <p style={{ background: '#e8f7ee', border: '1px solid #bfe6cf', borderRadius: 8, padding: '12px 14px', color: '#14532d' }}>
            <strong>No key required.</strong> Every check runs forever, free — there is no trial, no countdown
            and no phone-home. The optional free key below only adds update notifications (and supports the
            project&apos;s roadmap counter).
          </p>
        )}

        {licenseStatus === 'key-revoked' && (
          <p style={{ background: '#fef6e7', border: '1px solid #f0dfb8', borderRadius: 8, padding: '12px 14px', color: '#78350f' }}>
            <strong>This key was revoked.</strong> Nothing breaks: checks, history, reports and exports keep
            working exactly as before — only update notifications stopped. Grab a fresh free key below if you
            want them back.
          </p>
        )}

        <table>
          <tbody>
            <tr><th style={{ width: 220 }}>Status</th><td>{licenseStatus.charAt(0).toUpperCase() + licenseStatus.slice(1)}</td></tr>
            <tr><th>License key</th><td>{row.license_key || '\u2014 (none, optional)'}</td></tr>
            <tr><th>Installed at</th><td>{fmt(row.trial_started_at)}</td></tr>
            <tr><th>Activated at</th><td>{fmt(row.activated_at)}</td></tr>
            <tr><th>Last validated</th><td>{fmt(row.last_validated_at)}</td></tr>
          </tbody>
        </table>

        <div style={{ marginTop: 22, display: 'flex', gap: 26, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 280 }}>
            <h2 style={{ fontSize: 14, margin: '0 0 8px' }}>Activate a free key (optional)</h2>
            <p style={{ color: 'var(--muted)', fontSize: 12.5, margin: '0 0 12px' }}>
              Request a free Community key (format <code>2MNY-EC-XXXX-XXXX-XXXX-XXXX</code>) at{' '}
              <a href={`${serverUrl}/community-license`} target="_blank" rel="noopener noreferrer">{serverUrl}/community-license</a>
              {' '}— takes about 30 seconds. The key powers update notifications and the project&apos;s install
              counter, nothing else. All checks keep working with or without it, online or offline.
            </p>
            <form onSubmit={activate} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input
                type="text" placeholder="2MNY-EC-XXXX-XXXX-XXXX-XXXX" style={{ flex: 1, minWidth: 230 }}
                maxLength={64} required value={key} onChange={(e) => setKey(e.target.value)}
              />
              <button className="btn" type="submit" disabled={busy}>Activate</button>
            </form>
          </div>
          <div style={{ flex: '0 0 auto' }}>
            {row.status === 'licensed' && (
              <button className="btn btn-ghost" onClick={deactivate} disabled={busy}>Deactivate on this install</button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
