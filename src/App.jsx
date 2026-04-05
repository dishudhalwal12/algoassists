import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AppShell from './layouts/AppShell';
import { useAuth } from './hooks/useAuth';

const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const ErrorDetector = lazy(() => import('./pages/ErrorDetector'));
const GitHub = lazy(() => import('./pages/GitHub'));
const Documentation = lazy(() => import('./pages/Documentation'));
const Explainer = lazy(() => import('./pages/Explainer'));
const DiagramGenerator = lazy(() => import('./pages/DiagramGenerator'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));

function RouteLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-shell">
      <div className="glass-panel flex items-center gap-4 px-6 py-5 text-sm text-muted">
          <div className="skeleton-block h-11 w-11 rounded-full" />
          <div>
            <p className="font-semibold text-ink">Loading Algoassists workspace</p>
            <p className="mt-1 text-sm text-muted">Preparing routes, editors, and live account data.</p>
        </div>
      </div>
    </div>
  );
}

function ProtectedRoute({ children, adminOnly = false }) {
  const { user, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-shell">
        <div className="glass-panel flex items-center gap-4 px-6 py-5 text-sm text-muted">
          <div className="skeleton-block h-11 w-11 rounded-full" />
          <div>
            <p className="font-semibold text-ink">Loading Algoassists workspace</p>
            <p className="mt-1 text-sm text-muted">Preparing your editor, sessions, and dashboard surfaces.</p>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (adminOnly && profile?.role !== 'Admin') {
    return <Navigate to="/dashboard" replace state={{ denied: true }} />;
  }

  return children;
}

function PublicOnlyRoute({ children }) {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-shell">
        <div className="glass-panel flex items-center gap-4 px-6 py-5 text-sm text-muted">
          <div className="skeleton-block h-11 w-11 rounded-full" />
          <div>
            <p className="font-semibold text-ink">Loading Algoassists workspace</p>
            <p className="mt-1 text-sm text-muted">Preparing your editor, sessions, and dashboard surfaces.</p>
          </div>
        </div>
      </div>
    );
  }

  if (user) {
    return <Navigate to={profile?.role === 'Admin' ? '/admin' : '/dashboard'} replace />;
  }

  return children;
}

export default function App() {
  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <Login />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicOnlyRoute>
              <Register />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <AppShell title="Dashboard">
                <Dashboard />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/errors"
          element={
            <ProtectedRoute>
              <AppShell title="Error Detector">
                <ErrorDetector />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/github"
          element={
            <ProtectedRoute>
              <AppShell title="GitHub Integration">
                <GitHub />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/docs"
          element={
            <ProtectedRoute>
              <AppShell title="Documentation Generator">
                <Documentation />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/explain"
          element={
            <ProtectedRoute>
              <AppShell title="Code Explainer">
                <Explainer />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/diagram"
          element={
            <ProtectedRoute>
              <AppShell title="Diagram Generator">
                <DiagramGenerator />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute adminOnly>
              <AppShell title="Admin Panel">
                <AdminPanel />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
