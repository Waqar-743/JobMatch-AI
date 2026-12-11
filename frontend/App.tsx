import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { Search } from 'lucide-react';
import AppShell, { type NavItem } from './components/AppShell';
import { Spinner } from './components/ui';
import { AuthProvider, useAuth } from './lib/auth';
import Auth from './pages/Auth';
import Landing from './pages/Landing';
import ResultsPage from './pages/ResultsPage';
import SearchPage from './pages/SearchPage';

const NAV: NavItem[] = [
  { to: '/app', label: 'Search', icon: Search, end: true },
];

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="grid min-h-dvh place-items-center"><Spinner label="Loading your account" /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/register" element={<Auth mode="register" />} />
          <Route path="/app" element={<RequireAuth><AppShell nav={NAV} /></RequireAuth>}>
            <Route index element={<SearchPage />} />
            <Route path="searches/:id" element={<ResultsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
