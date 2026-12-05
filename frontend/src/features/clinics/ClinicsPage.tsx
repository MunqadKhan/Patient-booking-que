import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Clinic } from './clinics-api';
import { clinicsApi, workingDaysLabel, timeToDisplay } from './clinics-api';
import ClinicForm from './ClinicForm';
import { useAuth } from '../auth/useAuth';

const STATUS_STYLES: Record<string, string> = {
  ACTIVE: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  PENDING: 'border-amber-200 bg-amber-50 text-amber-700',
  SUSPENDED: 'border-red-200 bg-red-50 text-red-700',
};

/**
 * Clinics management page — lists clinics and lets a Super Admin create a new
 * one via the inline ClinicForm. Clinic-owner/receptionist users see the same
 * list scoped to their own clinics.
 */
export default function ClinicsPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await clinicsApi.list();
      setClinics(result.clinics);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load clinics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(input: Parameters<typeof clinicsApi.create>[0]) {
    setCreating(true);
    setError(null);
    try {
      const { clinic } = await clinicsApi.create(input);
      setClinics((current) => [...current, clinic]);
      setShowForm(false);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Clinics</h1>
          <p className="text-sm text-slate-500">
            {isSuperAdmin ? 'Manage and onboard clinics.' : 'Clinics you have access to.'}
          </p>
        </div>
        {isSuperAdmin && (
          <button
            onClick={() => setShowForm((v) => !v)}
            className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-700"
          >
            {showForm ? 'Cancel' : '+ New clinic'}
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {showForm && isSuperAdmin && (
        <ClinicForm onSubmit={handleCreate} submitLabel="Create clinic" submitting={creating} />
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading clinics...</p>
      ) : clinics.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          No clinics yet.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {clinics.map((clinic) => (
            <Link
              key={clinic.id}
              to={`/clinics/${clinic.id}`}
              className="block rounded-xl border border-slate-200 bg-white p-4 transition hover:border-teal-300 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold text-slate-900">{clinic.name}</h2>
                  <p className="text-xs text-slate-400">/{clinic.slug}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${
                    STATUS_STYLES[clinic.status] ?? 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  {clinic.status}
                </span>
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                {clinic.description ?? 'No description.'}
              </p>
              <p className="mt-3 text-xs text-slate-500">
                {workingDaysLabel(clinic.workingDays)} · {timeToDisplay(clinic.openingTime)}–
                {timeToDisplay(clinic.closingTime)}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
