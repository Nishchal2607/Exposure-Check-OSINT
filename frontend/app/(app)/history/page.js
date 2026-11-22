'use client';

import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiDelete } from '../../../lib/api';

const TYPES = ['email', 'username', 'phone', 'password', 'ip'];

function scoreColor(score) {
  if (score === null || score === undefined) return 'var(--dim)';
  return score < 40 ? 'var(--red)' : score < 70 ? 'var(--amber)' : 'var(--green)';
}

export default function HistoryPage() {
  const [checks, setChecks] = useState([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');

  async function load(type) {
    setLoading(true);
    const qs = type ? `?type=${encodeURIComponent(type)}` : '';
    const { ok, body } = await apiGet(`/api/history${qs}`);
    if (ok && body.ok) setChecks(body.checks || []);
    setLoading(false);
  }

  useEffect(() => { load(filter); }, [filter]);

  async function destroy(id) {
    if (!confirm('Delete this check?')) return;
    const { ok, body } = await apiDelete(`/api/history/${id}`);
    if (ok && body.ok) {
      setStatus('Check deleted.');
      setChecks((prev) => prev.filter((c) => c.id !== id));
    }
  }

  async function purge() {
    if (!confirm('Delete ALL stored checks? This cannot be undone.')) return;
    const { ok, body } = await apiPost('/api/history/purge');
    if (ok && body.ok) {
      setStatus(`${body.deleted} stored check(s) deleted. Nothing remains on this server.`);
      setChecks([]);
    }
  }

  return (
    <>
      <h1>History</h1>
      <p className="sub">
        Past checks, stored locally in this install&apos;s SQLite database only. Identifiers are kept as salted
        hashes + masked forms — delete anything, any time.
      </p>

      {status && <div className="flash flash-ok">{status}</div>}

      <div className="card">
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14 }}>
          <button className={`chip ${filter === '' ? 'chip-blue' : 'chip-gray'}`} style={{ border: 0, cursor: 'pointer', fontFamily: 'inherit' }} onClick={() => setFilter('')}>All</button>
          {TYPES.map((t) => (
            <button
              key={t}
              className={`chip ${filter === t ? 'chip-blue' : 'chip-gray'}`}
              style={{ border: 0, cursor: 'pointer', fontFamily: 'inherit' }}
              onClick={() => setFilter(t)}
            >
              {t}
            </button>
          ))}
          <div style={{ marginLeft: 'auto' }}>
            <button className="btn btn-danger" style={{ padding: '7px 14px', fontSize: 12 }} onClick={purge}>
              Purge all
            </button>
          </div>
        </div>

        {loading ? (
          <p style={{ color: 'var(--muted)', padding: 26, textAlign: 'center' }}>Loading…</p>
        ) : checks.length === 0 ? (
          <p style={{ color: 'var(--muted)', padding: 26, textAlign: 'center' }}>
            No checks yet — run your first one on the <a href="/">Check page</a>.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <tbody>
                <tr>
                  <th>#</th><th>Identifier</th><th>Type</th><th>Sources</th><th>Hits</th><th>Score</th><th>When</th><th></th>
                </tr>
                {checks.map((c) => (
                  <tr key={c.id}>
                    <td style={{ color: 'var(--dim)' }}>{c.id}</td>
                    <td><b>{c.identifier_masked}</b></td>
                    <td><span className="chip chip-gray">{c.type}</span></td>
                    <td>{c.total_sources}</td>
                    <td>{c.hits > 0 ? <span className="chip chip-red">{c.hits}</span> : <span className="chip chip-green">0</span>}</td>
                    <td>
                      {c.exposure_score !== null ? (
                        <b style={{ color: scoreColor(c.exposure_score) }}>{c.exposure_score}</b>
                      ) : (
                        <span style={{ color: 'var(--dim)' }}>&ndash;</span>
                      )}
                    </td>
                    <td style={{ color: 'var(--muted)', fontSize: 12 }}>
                      {c.created_at ? new Date(c.created_at).toLocaleString() : ''}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <a className="btn btn-ghost" style={{ padding: '5px 11px', fontSize: 11.5 }} href={`/report/${c.id}`} target="_blank" rel="noopener noreferrer">Report</a>{' '}
                      <a className="btn btn-ghost" style={{ padding: '5px 11px', fontSize: 11.5 }} href={`/report/${c.id}/export/json`}>JSON</a>{' '}
                      <a className="btn btn-ghost" style={{ padding: '5px 11px', fontSize: 11.5 }} href={`/report/${c.id}/export/csv`}>CSV</a>{' '}
                      <button
                        className="btn btn-ghost"
                        style={{ padding: '5px 11px', fontSize: 11.5, color: 'var(--red)' }}
                        onClick={() => destroy(c.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
