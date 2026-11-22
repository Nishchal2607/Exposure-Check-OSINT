'use client';

import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '../../../lib/api';

export default function SettingsPage() {
  const [values, setValues] = useState(null);
  const [sources, setSources] = useState([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiGet('/api/settings').then(({ ok, body }) => {
      if (ok && body.ok) {
        setValues(body.values);
        setSources(body.sources);
      }
    });
  }, []);

  function toggleSource(key) {
    setSources((prev) => prev.map((s) => (s.key === key ? { ...s, enabled: !s.enabled } : s)));
  }

  function setField(field, v) {
    setValues((prev) => ({ ...prev, [field]: v }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setStatus('');
    setError('');
    setBusy(true);
    const payload = {
      ...values,
      sources: sources.filter((s) => s.enabled).map((s) => s.key),
    };
    const { ok, body } = await apiPost('/api/settings', payload);
    setBusy(false);
    if (ok && body.ok) {
      setStatus(body.message || 'Settings saved.');
    } else {
      setError(body.error || 'Could not save settings.');
    }
  }

  if (!values) {
    return (
      <>
        <h1>Settings</h1>
        <p style={{ color: 'var(--muted)' }}>Loading…</p>
      </>
    );
  }

  return (
    <>
      <h1>Settings</h1>
      <p className="sub">
        Own-use tuning. Quotas protect the third-party sources as much as this install; the honest UA string
        is sent with every source lookup.
      </p>

      {status && <div className="flash flash-ok">{status}</div>}
      {error && <div className="flash flash-err">{error}</div>}

      <div className="card">
        <form onSubmit={onSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '0 22px' }}>
            <div>
              <label htmlFor="daily_check_limit">Daily check limit</label>
              <input
                id="daily_check_limit" type="number" min={1} max={100000} required
                value={values.daily_check_limit}
                onChange={(e) => setField('daily_check_limit', e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="burst_per_minute">Burst limit (checks / minute)</label>
              <input
                id="burst_per_minute" type="number" min={2} max={120} required
                value={values.burst_per_minute}
                onChange={(e) => setField('burst_per_minute', e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="cache_ttl_seconds">Result cache TTL (seconds)</label>
              <input
                id="cache_ttl_seconds" type="number" min={60} max={86400} required
                value={values.cache_ttl_seconds}
                onChange={(e) => setField('cache_ttl_seconds', e.target.value)}
              />
              <p style={{ color: 'var(--dim)', fontSize: 11.5, margin: '6px 0 0' }}>
                Breach data changes slowly — 1800s (30 min) is a good default.
              </p>
            </div>
            <div>
              <label htmlFor="user_agent">User-Agent for source lookups</label>
              <input
                id="user_agent" type="text" maxLength={300} required
                value={values.user_agent}
                onChange={(e) => setField('user_agent', e.target.value)}
              />
            </div>
          </div>

          <h2 style={{ fontSize: 14, margin: '26px 0 6px' }}>Sources</h2>
          <p style={{ color: 'var(--muted)', fontSize: 12.5, margin: '0 0 12px' }}>
            Unchecked sources are skipped entirely (no requests sent to them). All {sources.length} are keyless
            and read-only.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(290px,1fr))', gap: 8 }}>
            {sources.map((s) => (
              <label
                key={s.key}
                style={{
                  display: 'flex', gap: 10, alignItems: 'center', background: 'var(--bg-soft)',
                  border: '1px solid var(--line)', borderRadius: 10, padding: '10px 13px', margin: 0,
                  cursor: 'pointer', fontWeight: 600, color: 'var(--text)', fontSize: 12.5,
                }}
              >
                <input
                  type="checkbox" checked={s.enabled} onChange={() => toggleSource(s.key)}
                  style={{ width: 16, height: 16, accentColor: '#22D3EE' }}
                />
                <span>
                  {s.label}<br />
                  <span style={{ color: 'var(--dim)', fontSize: 11 }}>{s.category}</span>
                </span>
              </label>
            ))}
          </div>

          <div style={{ marginTop: 22 }}>
            <button className="btn" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
          </div>
        </form>
      </div>
    </>
  );
}
