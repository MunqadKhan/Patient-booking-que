import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Clinic } from './clinics-api';
import { clinicsApi, workingDaysLabel, timeToDisplay } from './clinics-api';
import ClinicForm from './ClinicForm';
import { useAuth } from '../auth/useAuth';

const STATUS_STYLES: Record<string, string> = {
  ACTIVE: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  PENDING: 'border-amber-200 bg-amber-50 text-amber-700',
  SUSPENDED: 'border-red-200 bg-red-50 text-red-700',
};

const NEXT_STATUS: Record<string, string> = {
  PENDING: 'ACTIVE',
  ACTIVE: 'SUSPENDED',
  SUSPENDED: 'ACTIVE',
};

/**
 * Clinic detail / owner dashboard. Shows the clinic profile and lets the owner
 * or a Super Admin edit the profile and change the clinic's status.
 */
export default function ClinicDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const [clinic, setClinic] = useState<Clinic | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canManage = user?.role === 'SUPER_ADMIN' || clinic?.ownerId === user?.id || user?.role === 'CLINIC_OWNER';

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const result = await clinicsApi.getById(id);
      setClinic(result.clinic);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load clinic.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleUpdate(input: Partial<Parameters<typeof clinicsApi.update>[1]>) {
    if (!id) return;
    setSaving(true);
    setError(null);
    try {
      const { clinic: updated } = await clinicsApi.update(id, input);
      setClinic(updated);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save clinic.');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(status: string) {
    if (!id) return;
    setError(null);
    try {
      const { clinic: updated } = await clinicsApi.setStatus(id, status);
      setClinic(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change status.');
    }
  }

  if (loading) {
    return <p className="text-sm text-slate-500">Loading clinic...</p>;
  }

  if (!clinic) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <p className="text-sm text-red-600">{error ?? 'Clinic not found.'}</p>
        <Link to="/clinics" className="text-sm text-teal-600 hover:underline">
          ← Back to clinics
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/clinics" className="inline-block text-sm text-teal-600 hover:underline">
        ← Back to clinics
      </Link>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">{clinic.name}</h1>
          <p className="text-sm text-slate-400">/{clinic.slug}</p>
        </div>
        <span
          className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${
            STATUS_STYLES[clinic.status] ?? 'border-slate-200 bg-slate-50 text-slate-600'
          }`}
        >
          {clinic.status}
        </span>
      </div>

      {canManage && (
        <div className="flex items-center gap-2">
          <button
            onClick={() => setEditing((v) => !v)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
          >
            {editing ? 'Cancel' : 'Edit profile'}
          </button>
          <button
            onClick={() => handleStatusChange(NEXT_STATUS[clinic.status] ?? 'ACTIVE')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
          >
            Set status: {NEXT_STATUS[clinic.status] ?? 'ACTIVE'}
          </button>
        </div>
      )}

      {editing ? (
        <ClinicForm
          initial={clinic}
          onSubmit={handleUpdate}
          submitLabel="Save changes"
          submitting={saving}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-medium uppercase tracking-wide text-slate-500">Details</h2>
            <p className="mt-2 text-sm text-slate-700">{clinic.description ?? 'No description.'}</p>
            <p className="mt-2 text-sm text-slate-600">{clinic.address ?? 'No address.'}</p>
            <p className="mt-1 text-sm text-slate-600">{clinic.contactNumber ?? 'No contact number.'}</p>
            <p className="mt-1 text-sm text-slate-600">Timezone: {clinic.timezone}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-medium uppercase tracking-wide text-slate-500">Operating hours</h2>
            <p className="mt-2 text-sm text-slate-700">
              {workingDaysLabel(clinic.workingDays)}
            </p>
            <p className="mt-1 text-sm text-slate-700">
              {timeToDisplay(clinic.openingTime)} – {timeToDisplay(clinic.closingTime)}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Booking: {clinic.bookingEnabled ? 'Enabled' : 'Disabled'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
