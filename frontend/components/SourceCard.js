'use client';

import AccountTile from './AccountTile';

const SEV = {
  critical: ['Critical', '#F87171'],
  high: ['High', '#FB923C'],
  medium: ['Medium', '#FBBF24'],
  low: ['Low', '#60A5FA'],
  info: ['Info', '#94A6C8'],
};

const SKIP_FIELDS = new Set([
  'accounts', 'found_accounts', 'profile_urls', 'suffixes', 'credential_lines',
  'unavailable_examples', 'found_confirmed', 'found_probable', 'clean_sites',
]);

function fieldValue(v) {
  if (v === null || v === undefined || v === '') return null;
  if (Array.isArray(v)) {
    const shown = v.slice(0, 12).join(', ');
    return v.length > 12 ? `${shown} +${v.length - 12} more` : shown;
  }
  if (typeof v === 'object') {
    try {
      return JSON.stringify(v).slice(0, 220);
    } catch {
      return '';
    }
  }
  return String(v);
}

export default function SourceCard({ src, delayMs }) {
  const sev = SEV[src.severity] || SEV.info;
  const d = src.data || {};
  const accounts = d.accounts || d.found_accounts || [];
  const letter = (src.label || '?').trim().charAt(0).toUpperCase() || '?';

  const kvEntries = Object.keys(d)
    .filter((k) => !SKIP_FIELDS.has(k))
    .map((k) => [k, fieldValue(d[k])])
    .filter(([, v]) => v !== null);

  return (
    <div className="ox-card" style={{ animationDelay: `${Math.min(delayMs, 400)}ms` }}>
      <div className="ox-head">
        <span className="ox-src-logo"><span className="ox-tile">{letter}</span></span>
        <div className="ox-head-main">
          <div className="ox-title">
            {src.label}
            {src.status === 'hit' && (
              <span className="chip" style={{ background: `${sev[1]}22`, color: sev[1] }}>{sev[0]}</span>
            )}
          </div>
          <div className="ox-summary">{src.summary}</div>
        </div>
        <div className="ox-head-side">
          {src.status === 'hit' ? (
            <span className="chip chip-red">exposed</span>
          ) : src.status === 'clean' ? (
            <span className="chip chip-green">clear</span>
          ) : (
            <span className="chip chip-gray">unavailable</span>
          )}
        </div>
      </div>

      {accounts.length > 0 && (
        <div className="ox-accounts">
          {accounts.slice(0, 60).map((a, i) => <AccountTile key={a.site + i} account={a} />)}
          {accounts.length > 60 && <span className="ox-acct more">+{accounts.length - 60} more</span>}
        </div>
      )}
      {(d.found_confirmed !== undefined || d.found_probable !== undefined) && accounts.length > 0 && (
        <div className="ox-conf-line">
          {d.found_confirmed || 0} confirmed (page content verified) &middot; {d.found_probable || 0} probable (status code only)
        </div>
      )}

      {Array.isArray(d.clean_sites) && d.clean_sites.length > 0 && (
        <details className="ox-clean">
          <summary>not found on {d.clean_sites.length} other assessed platforms</summary>
          <span className="ox-clean-list">{d.clean_sites.slice(0, 160).join(' \u00b7 ')}</span>
        </details>
      )}

      {kvEntries.length > 0 && (
        <div className="ox-body">
          {kvEntries.map(([k, v]) => (
            <div className="ox-kv" key={k}><span>{k}</span><b>{v}</b></div>
          ))}
        </div>
      )}
    </div>
  );
}
