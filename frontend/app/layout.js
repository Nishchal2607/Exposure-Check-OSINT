import './globals.css';

export const metadata = {
  title: 'Exposure-Check-OSINT',
  description: 'Check if an email, username, phone number, password, domain or IP is exposed.',
  robots: 'noindex, nofollow',
  icons: { icon: '/favicon.svg' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
