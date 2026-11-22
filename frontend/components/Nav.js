'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { apiPost } from '../lib/api';

const LINKS = [
  { href: '/', label: 'Check' },
  { href: '/history', label: 'History' },
  { href: '/settings', label: 'Settings' },
  { href: '/license', label: 'License' },
];

export default function Nav() {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await apiPost('/api/logout');
    router.replace('/login');
  }

  return (
    <nav className="nav">
      <div className="nav-in">
        <Link className="brand" href="/">
          <span className="dot">🛡️</span> Exposure-Check-OSINT
        </Link>
        <div className="nav-links">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={pathname === l.href ? 'active' : ''}>
              {l.label}
            </Link>
          ))}
          <button className="linklike" onClick={signOut}>Sign out</button>
        </div>
      </div>
    </nav>
  );
}
