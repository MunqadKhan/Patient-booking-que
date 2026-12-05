import { Link, Navigate, Route, Routes, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from './features/auth/useAuth';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import ClinicsPage from './features/clinics/ClinicsPage';
import ClinicDetailPage from './features/clinics/ClinicDetailPage';

/**
 * Authenticated landing shell. Shows the real signed-in user from the backend
 * session, a top nav, and routes feature screens inside the layout.
 */
function DashboardLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="mx-auto flex max-w-5xl items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-600 font-bold text-white">
            CF
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">ClinicFlow</h1>
            <p className="text-xs text-slate-500">Clinic workspace</p>
          </div>
        </div>
        <nav className="flex items-center gap-2">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-teal-50 text-teal-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`
            }
          >
            Overview
          </NavLink>
          <NavLink
            to="/clinics"
            className={({ isActive }) =>
              `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-teal-50 text-teal-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`
            }
          >
            Clinics
          </NavLink>
          <button
            onClick={logout}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
          >
            Sign out
          </button>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl p-6">
        <Outlet />
      </main>

      <footer className="mx-auto max-w-5xl px-6 pb-6 text-xs text-slate-400">
        Signed in as {user?.fullName} ({user?.role})
      </footer>
    </div>
  );
}

function DashboardPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold tracking-tight text-slate-900">Overview</h2>
      <div className="grid gap-4 sm:grid-cols-2">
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
      </div>
      <p className="text-sm text-slate-500">
        Use the <Link to="/clinics" className="font-medium text-teal-600 hover:underline">Clinics</Link> tab to
        manage clinic profiles, operating hours, and status.
      </p>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/clinics" element={<ClinicsPage />} />
        <Route path="/clinics/:id" element={<ClinicDetailPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
