'use client';

import { useEffect, useMemo, useState } from 'react';
import { apiGet, apiPost } from '../../lib/api';
import Gauge from '../../components/Gauge';
import SourceCard from '../../components/SourceCard';

const TABS = [
  { type: 'email', label: '📧 Email' },
  { type: 'username', label: '👤 Username' },
  { type: 'phone', label: '📱 Phone' },
  { type: 'password', label: '🔑 Password' },
  { type: 'domain', label: '🗺️ Domain' },
  { type: 'ip', label: '🌐 IP' },
];

const PLACEHOLDERS = {
  email: 'email@example.com',
  username: 'username (e.g. johndoe)',
  phone: '+880 1712-345678',
  password: 'type a password — hashed in your browser, never sent',
  domain: 'example.com — public TLS & registry footprint',
  ip: '8.8.8.8 or 2606:4700::1111',
};

const CATS = {
  stealer: { label: 'Credential Exposure — Stealer Logs', color: '#F87171' },
  breach: { label: 'Breach Data & Leaked Credentials', color: '#FBBF24' },
  reputation: { label: 'Reputation Signals', color: '#60A5FA' },
  profile: { label: 'Profile & Social Footprint', color: '#A78BFA' },
  email: { label: 'Email Intelligence', color: '#34D399' },
  infra: { label: 'Infrastructure & Network', color: '#22D3EE' },
};
const CAT_ORDER = ['stealer', 'breach', 'profile', 'email', 'reputation', 'infra'];

function detectType(q) {
  q = q.trim();
  if (!q) return 'email';
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(q)) return 'email';
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(q)) return 'ip';
  if (q.includes(':') && /^[0-9a-fA-F:]+$/.test(q) && (q.match(/:/g) || []).length >= 2) return 'ip';
  if (/^\+?\d[\d\s().-]{6,20}$/.test(q)) return 'phone';
  const d = q.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();
  if (d.indexOf('.') !== -1 && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)) return 'domain';
  return 'username';
}

async function sha1Hex(str) {
  if (!(window.crypto && crypto.subtle)) {
    throw new Error('Web Crypto unavailable — use a modern browser for password checks.');
  }
  const buf = new TextEncoder().encode(str);
  const digest = await crypto.subtle.digest('SHA-1', buf);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function PasswordVerdict({ check, fullHash }) {
  const pwn = (check.sources || []).find((x) => x.key === 'pwnedpasswords');
  if (!pwn || !pwn.data || !pwn.data.suffixes) return null;

  const lines = String(pwn.data.suffixes).split('\n');
  let found = null;
  for (const line of lines) {
    const [suffix, countStr] = line.split(':');
    if (suffix && pwn.data.range + suffix === fullHash) {
      found = parseInt(countStr, 10) || 0;
      break;
    }
  }

  return (
    <div className="card" style={{ marginTop: 14 }}>
      {found === null ? (
        <>
          <b>Password check complete</b>
          <p style={{ color: 'var(--muted)', fontSize: 12.5, margin: '6px 0 0' }}>
            The database range was fetched and matched locally in your browser. No match could be confirmed for this exact password hash.
          </p>
        </>
      ) : found === 0 ? (
        <>
          <b style={{ color: 'var(--green)' }}>Good news — no exact match</b>
          <p style={{ color: 'var(--muted)', fontSize: 12.5, margin: '6px 0 0' }}>
            This password was not found in the breach corpora indexed by HIBP Pwned Passwords. Still avoid reuse — one breach tomorrow changes this verdict.
          </p>
        </>
      ) : (
        <>
          <b style={{ color: 'var(--red)' }}>This password is burned</b>
          <p style={{ color: 'var(--muted)', fontSize: 12.5, margin: '6px 0 0' }}>
            It appears <strong>{found.toLocaleString()} times</strong> in known breach corpora. Change it everywhere you used it — and never reuse it again.
          </p>
        </>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const [meta, setMeta] = useState(null); // { stats, sources, initialType, initialQuery }
  const [type, setType] = useState('email');
  const [value, setValue] = useState('');
  const [quota, setQuota] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [check, setCheck] = useState(null);
  const [fullHash, setFullHash] = useState('');

  useEffect(() => {
    apiGet('/api/dashboard').then(({ ok, body }) => {
      if (ok && body.ok) {
        setMeta(body);
        setType(body.initialType || 'email');
        setValue(body.initialQuery || '');
      }
    });
  }, []);

  function selectTab(t) {
    setType(t);
  }

  function onInputChange(v) {
    setValue(v);
    if (type !== 'password') setType(detectType(v));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    const val = value.trim();
    if (!val) {
      setError('Please enter an email, username, phone number, IP or password first.');
      return;
    }
    setBusy(true);
    try {
      let payload;
      if (type === 'password') {
        const h = await sha1Hex(val);
        setFullHash(h);
        payload = { type: 'password', prefix: h.substring(0, 5) };
      } else {
        setFullHash('');
        payload = { type, q: val };
      }
      const { body } = await apiPost('/api/check', payload);
      if (body.quota) setQuota(body.quota);
      if (!body.ok) {
        setError(body.error || 'Check failed — please retry.');
        setCheck(null);
      } else {
        setCheck(body.check);
      }
    } catch (err) {
      setError((err && err.message) || 'Network error — please retry.');
    } finally {
      setBusy(false);
    }
  }

  const groups = useMemo(() => {
    if (!check) return [];
    const byCat = {};
    (check.sources || []).forEach((src) => {
      const k = CATS[src.category] ? src.category : 'reputation';
      if (!byCat[k]) byCat[k] = [];
      byCat[k].push(src);
    });
    return Object.keys(byCat)
      .sort((a, b) => CAT_ORDER.indexOf(a) - CAT_ORDER.indexOf(b))
      .map((k) => ({ key: k, list: byCat[k] }));
  }, [check]);

  const s = check?.summary || {};
  const riskColor = s.exposure_score == null ? '#94A6C8' : s.exposure_score < 40 ? '#F87171' : s.exposure_score < 70 ? '#FBBF24' : '#34D399';

  let cardIdx = 0;

  return (
    <>
      <h1>Exposure Check</h1>
      <p className="sub">
        Check if an email, username, phone number, password, domain or IP is exposed — breaches, stealer logs,
        linked accounts, public data. Read-only lookups against {meta?.sources?.length ?? '…'} keyless sources.
        Identifiers you are authorized to check only.
      </p>

      <div className="card" style={{ padding: 22 }}>
        <form onSubmit={onSubmit} autoComplete="off">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
            {TABS.map((t) => (
              <button
                key={t.type}
                type="button"
                className={`ox-tab${type === t.type ? ' active' : ''}`}
                onClick={() => selectTab(t.type)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              type={type === 'password' ? 'password' : 'text'}
              style={{ flex: 1, minWidth: 240 }}
              placeholder={PLACEHOLDERS[type] || ''}
              autoComplete={type === 'password' ? 'new-password' : 'off'}
              value={value}
              onChange={(e) => onInputChange(e.target.value)}
              autoFocus
            />
            <button className="btn" type="submit" disabled={busy}>
              {busy ? 'Checking…' : 'Check exposure \u2192'}
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10, alignItems: 'center' }}>
            <span className="chip chip-blue">type: {type}</span>
            {meta?.stats && (
              <>
                <span className="chip chip-gray">{Number(meta.stats.breaches).toLocaleString()}+ breaches indexed</span>
                <span className="chip chip-gray">{(meta.stats.records / 1_000_000_000).toFixed(1)}B+ leaked records</span>
                <span className="chip chip-gray">{Math.round(meta.stats.infections / 1_000_000)}M stealer infections</span>
                <span className="chip chip-gray">{meta.stats.sources} live sources</span>
              </>
            )}
            {quota && (
              <span className={`chip ${quota.remaining > 0 ? 'chip-green' : 'chip-red'}`} style={{ marginLeft: 'auto' }}>
                {quota.remaining} / {quota.limit} checks left today
              </span>
            )}
          </div>
          {error && <p className="flash flash-err" style={{ margin: '12px 0 0' }}>{error}</p>}
          <p style={{ color: 'var(--dim)', fontSize: 11.5, margin: '12px 0 0' }}>
            Password checks hash your input in your browser with SHA-1 and send only a 5-character prefix —
            your password never leaves this device, not even hashed in full. See docs/PRIVACY.md.
          </p>
        </form>
      </div>

      {check && (
        <div style={{ marginTop: 22 }}>
          <div className="card" style={{ display: 'flex', gap: 26, alignItems: 'center', flexWrap: 'wrap' }}>
            <Gauge score={s.exposure_score ?? null} />
            <div style={{ flex: 1, minWidth: 240 }}>
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>Checked identifier</div>
              <div style={{ fontSize: 19, fontWeight: 800, margin: '2px 0 8px' }}>{check.identifier_masked || '\u2013'}</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: riskColor }}>{s.risk_label || '\u2013'}</div>
              <div style={{ color: 'var(--muted)', fontSize: 12.5, marginTop: 4 }}>
                {(s.sources_assessed || 0)} of {(s.sources_supporting || 0)} sources assessed
                {s.sources_unavailable > 0 ? ` (${s.sources_unavailable} temporarily unavailable)` : ''}
                {' \u00b7 '}
                {s.hits > 0 ? `${s.hits} source(s) reported exposure` : 'no exposure signals found'}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                {s.hits > 0 ? (
                  <span className="chip chip-red">{s.hits} exposure signal(s)</span>
                ) : (
                  <span className="chip chip-green">no exposure signals found</span>
                )}
                <span className="chip chip-gray">{s.sources_assessed || 0} sources checked</span>
              </div>
            </div>
            {check.check_id && (
              <>
                <a className="btn btn-ghost" href={`/report/${check.check_id}`} target="_blank" rel="noopener noreferrer">📄 Open report</a>
                <a className="btn btn-ghost" href={`/report/${check.check_id}/export/json`}>⬇ JSON</a>
                <a className="btn btn-ghost" href={`/report/${check.check_id}/export/csv`}>⬇ CSV</a>
              </>
            )}
          </div>

          {check.type === 'password' && <PasswordVerdict check={check} fullHash={fullHash} />}

          <div style={{ marginTop: 14 }}>
            {groups.map((g, gi) => {
              const nHit = g.list.filter((x) => x.status === 'hit').length;
              const nClean = g.list.filter((x) => x.status === 'clean').length;
              const nUn = g.list.length - nHit - nClean;
              return (
                <div key={g.key}>
                  <div className={`ox-sec-head${gi > 0 ? ' mt' : ''}`}>
                    <span style={{ color: CATS[g.key].color, fontWeight: 800, fontSize: 13 }}>{CATS[g.key].label}</span>
                    <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {nHit > 0 && <span className="chip chip-red">{nHit} exposed</span>}
                      {nClean > 0 && <span className="chip chip-green">{nClean} clear</span>}
                      {nUn > 0 && <span className="chip chip-gray">{nUn} unavailable</span>}
                      <span className="chip chip-gray">{g.list.length} source{g.list.length > 1 ? 's' : ''}</span>
                    </span>
                  </div>
                  <div className="ox-sec">
                    {g.list.map((src) => {
                      const delay = Math.min(cardIdx * 45, 400);
                      cardIdx += 1;
                      return <SourceCard key={src.key} src={src} delayMs={delay} />;
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {meta?.sources && (
        <div className="card" style={{ marginTop: 26 }}>
          <div style={{ fontWeight: 800, marginBottom: 4 }}>🔎 All {meta.sources.length} sources in this install</div>
          <p style={{ color: 'var(--muted)', fontSize: 12.5, margin: '0 0 12px' }}>
            Every source is keyless (no API keys, no accounts), read-only, and can be disabled on the Settings page.
            Full per-source details: docs/SOURCES.md.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {meta.sources.map((s2) => (
              <span className="chip chip-gray" key={s2.key} title={s2.category}>{s2.label}</span>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
