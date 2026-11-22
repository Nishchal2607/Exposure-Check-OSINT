'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiGet } from '../lib/api';

export default function AuthGuard({ children }) {
  const router = useRouter();
  const [status, setStatus] = useState('checking'); // checking | ok | redirecting

  useEffect(() => {
    let cancelled = false;
    apiGet('/api/session').then(({ ok, body }) => {
      if (cancelled) return;
      if (ok && body.authenticated) {
        setStatus('ok');
      } else {
        setStatus('redirecting');
        router.replace('/login');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (status !== 'ok') {
    return (
      <div className="wrap" style={{ paddingTop: 40 }}>
        <p style={{ color: 'var(--muted)' }}>Checking session…</p>
      </div>
    );
  }

  return children;
}
