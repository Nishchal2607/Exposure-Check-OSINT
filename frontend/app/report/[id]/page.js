'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { apiGet } from '../../../lib/api';

function riskLabel(score, hits) {
  if (score === null || score === undefined) return 'Not assessed';
  if (hits === 0) return 'No exposure found';
  if (score < 40) return 'Critical exposure';
  if (score < 70) return 'Elevated exposure';
  if (score < 95) return 'Minor exposure';
  return 'Low exposure';
}

function scoreColor(score) {
  if (score === null || score === undefined) return '#64748B';
  return score < 40 ? '#B91C1C' : score < 70 ? '#B45309' : '#166534';
}

export default function ReportPage() {
  const { id } = useParams();
  const [check, setCheck] = useState(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    apiGet(`/api/report/${id}`).then(({ ok, body }) => {
      if (ok && body.ok) setCheck(body.check); else setNotFound(true);
    });
  }, [id]);

  if (notFound) return <div className="report-body"><div className="report-page"><p>Report not found.</p></div></div>;
  if (!check) return <div className="report-body"><div className="report-page"><p>Loading…</p></div></div>;

  const score = check.exposure_score;
  const label = riskLabel(score, check.hits);
  const color = scoreColor(score);
  const sources = check.results || [];

  return (
    <div className="report-body">
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <button className="print-btn" onClick={() => window.print()}>🖨 Print / Save as PDF</button>
      <div className="export-btns">
        <a href={`/report/${check.id}/export/json`}>⬇ JSON</a>
        <a href={`/report/${check.id}/export/csv`}>⬇ CSV</a>
      </div>
      <div className="report-page">
        <div className="report-head">
          <div>
            <h1>Exposure Report — {check.identifier_masked}</h1>
            <div className="report-meta">
              Exposure-Check-OSINT · Check #{check.id} ·{' '}
              {check.created_at ? new Date(check.created_at).toISOString().slice(0, 16).replace('T', ' ') : ''} UTC
            </div>
          </div>
          <div className="report-meta">Generated locally — no third party received this document.</div>
        </div>

        <div className="report-scorebox">
          <div>
            <div className="report-big" style={{ color }}>
              {score ?? '\u2013'}
              {score !== null && <span style={{ fontSize: 16, color: '#64748B' }}> / 100</span>}
            </div>
            <div className="report-meta">exposure score · 100 = clean, 0 = maximum exposure</div>
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 15, color }}>{label.toUpperCase()}</div>
            <div style={{ fontWeight: 800, marginTop: 6 }}>
              {check.hits} exposure signal(s) across {check.total_sources} assessed sources
            </div>
            <div className="report-meta">Type: {check.type} · Identifier shown masked by design.</div>
          </div>
        </div>

        <h2 style={{ fontSize: 15 }}>Source results</h2>
        <table>
          <tbody>
            <tr><th style={{ width: '26%' }}>Source</th><th style={{ width: '12%' }}>Status</th><th>Summary</th></tr>
            {sources.map((src, i) => {
              const d = src.data || {};
              const foundAccounts = d.found_accounts || [];
              const cleanSites = d.clean_sites || [];
              return (
                <tr key={src.key || i}>
                  <td>
                    <b>{src.label || src.key}</b>
                    <div className="report-meta">{src.category || ''}</div>
                  </td>
                  <td>
                    <span className={`r-chip ${src.status === 'hit' ? 'r-hit' : src.status === 'clean' ? 'r-clean' : 'r-unavail'}`}>
                      {src.status}
                    </span>
                    {src.status === 'hit' && src.severity && (
                      <div style={{ marginTop: 4 }}>
                        <span className={`r-chip r-sev-${src.severity}`}>{src.severity}</span>
                      </div>
                    )}
                  </td>
                  <td>
                    {src.summary || ''}
                    {foundAccounts.length > 0 && (
                      <div style={{ marginTop: 6 }}>
                        {foundAccounts.slice(0, 30).map((fa, fi) => (
                          <span
                            key={fa.site + fi}
                            className={`r-chip ${fa.confidence === 'confirmed' ? 'r-clean' : 'r-sev-low'}`}
                            style={{ margin: '2px 3px 0 0', fontWeight: 600 }}
                          >
                            {fa.site}{fa.confidence ? ` \u00b7 ${fa.confidence}` : ''}
                          </span>
                        ))}
                        {foundAccounts.length > 30 && <span className="report-meta">+{foundAccounts.length - 30} more</span>}
                      </div>
                    )}
                    {cleanSites.length > 0 && (
                      <div style={{ marginTop: 4, fontSize: 11, color: '#94A6C8' }}>
                        <details>
                          <summary style={{ cursor: 'pointer', color: '#64748B' }}>
                            not found on {cleanSites.length} other assessed platforms
                          </summary>
                          <span style={{ wordBreak: 'break-word' }}>{cleanSites.slice(0, 160).join(' \u00b7 ')}</span>
                        </details>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {sources.length === 0 && (
              <tr><td colSpan={3} style={{ color: '#64748B' }}>
                No per-source details stored for this check (password checks store no result data by design —
                matching happens in your browser).
              </td></tr>
            )}
          </tbody>
        </table>

        <div className="report-footer">
          Exposure-Check-OSINT — self-hosted personal exposure checker (Apache-2.0). Read-only lookups against
          public sources; results reflect publicly available data at check time. Identifiers you are authorized
          to check only. Companion product for domain/website security: Website Vulnerability Scanner CE on
          GitHub.
        </div>
      </div>
    </div>
  );
}
