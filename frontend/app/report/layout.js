import AuthGuard from '../../components/AuthGuard';

export default function ReportLayout({ children }) {
  return <AuthGuard>{children}</AuthGuard>;
}
