import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './features/auth/useAuth';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';

/**
 * Authenticated landing shell. Shows the real signed-in user from the backend
 * session — no fake dashboards. Feature screens are added in later phases.
 */
function DashboardPage() {
  const { user, logout } = useAuth();

  return (
    <main className="mx-auto min-h-screen max-w-3xl bg-slate-50 p-6">
      <header className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-600 font-bold text-white">
            CF
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">ClinicFlow</h1>
            <p className="text-xs text-slate-500">Clinic workspace</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
        >
          Sign out
        </button>
      </header>

      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Signed in as</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">{user?.fullName}</p>
          <p className="text-sm text-slate-600">{user?.email}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Role</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">{user?.role}</p>
          {user?.clinicId && (
            <p className="text-sm text-slate-600">Clinic ID: {user.clinicId}</p>
          )}
        </div>
      </section>

      <p className="mt-6 text-sm text-slate-500">
        Feature dashboards (queue, doctors, booking) arrive in their respective phases.
      </p>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
