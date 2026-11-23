import AuthGuard from '../../components/AuthGuard';
import Nav from '../../components/Nav';

export default function AppLayout({ children }) {
  return (
    <AuthGuard>
      <Nav />
      <div className="wrap">
        {children}
        <div className="footer">
          <span>Exposure-Check-OSINT — self-hosted, keyless, no AI.</span>
          <a href="https://github.com/nishanthsr07/Exposure-Check-OSINT" target="_blank" rel="noopener noreferrer">GitHub</a>
          <a href="https://github.com/RanaKhan77/Website-Vulnerability-Scanner" target="_blank" rel="noopener noreferrer">
            Need domain/website scanning? The 200-scanner CE →
          </a>
        </div>
      </div>
    </AuthGuard>
  );
}
