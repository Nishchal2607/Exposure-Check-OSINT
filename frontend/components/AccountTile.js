'use client';

import { useState } from 'react';

export default function AccountTile({ account }) {
  const [failed, setFailed] = useState(false);
  const site = account.site || '?';
  const letter = String(site).trim().charAt(0).toUpperCase() || '?';
  const key = encodeURIComponent(String(site).toLowerCase().replace(/[^a-z0-9]+/g, '_'));
  const confirmed = account.confidence === 'confirmed';
  const probable = account.confidence === 'probable';

  return (
    <a className="ox-acct" href={account.url || '#'} target="_blank" rel="noopener noreferrer" title={site}>
      {failed ? (
        <span className="ox-tile">{letter}</span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="lg" src={`/osint-logo/${key}`} alt="" onError={() => setFailed(true)} />
      )}
      {confirmed && <i className="ox-conf conf-c" title="confirmed: page content verified">&#10003;</i>}
      {probable && <i className="ox-conf conf-p" title="probable: status code only">~</i>}
      <span>{site}</span>
    </a>
  );
}
