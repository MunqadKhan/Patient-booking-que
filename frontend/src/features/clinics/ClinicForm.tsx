import { useState } from 'react';
import type { Clinic, ClinicInput } from './clinics-api';
import { workingDaysLabel, timeToDisplay } from './clinics-api';

interface ClinicFormProps {
  initial?: Clinic | null;
  onSubmit: (input: ClinicInput) => Promise<void>;
  submitLabel: string;
  submitting?: boolean;
  errorMessage?: string | null;
}

const DAYS = [
  { value: 0, label: 'Sun' },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
];

/**
 * Clinic profile + operating-hours form, shared by the create and edit flows.
 * Collects the fields the `clinics` table stores and submits them via the API.
 */
export default function ClinicForm({
  initial,
  onSubmit,
  submitLabel,
  submitting,
  errorMessage,
}: ClinicFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [address, setAddress] = useState(initial?.address ?? '');
  const [contactNumber, setContactNumber] = useState(initial?.contactNumber ?? '');
  const [timezone, setTimezone] = useState(initial?.timezone ?? 'Asia/Karachi');
  const [workingDays, setWorkingDays] = useState<number[]>(initial?.workingDays ?? [1, 2, 3, 4, 5]);
  const [openingTime, setOpeningTime] = useState(timeToDisplay(initial?.openingTime ?? '09:00'));
  const [closingTime, setClosingTime] = useState(timeToDisplay(initial?.closingTime ?? '17:00'));
  const [localError, setLocalError] = useState<string | null>(null);

  function toggleDay(day: number) {
    setWorkingDays((current) =>
      current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort((a, b) => a - b),
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLocalError(null);

    if (!name.trim()) {
      setLocalError('Clinic name is required.');
      return;
    }
    if (workingDays.length === 0) {
      setLocalError('Select at least one working day.');
      return;
    }

    const input: ClinicInput = {
      name: name.trim(),
      slug: slug.trim() || undefined,
      description: description.trim() || null,
      address: address.trim() || null,
      contactNumber: contactNumber.trim() || null,
      timezone,
      workingDays,
      openingTime,
      closingTime,
    };

    try {
      await onSubmit(input);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not save clinic.');
    }
  }

  const error = localError ?? errorMessage;

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-xl border border-slate-200 bg-white p-6"
    >
      <h2 className="text-lg font-semibold tracking-tight text-slate-900">
        {initial ? 'Clinic profile' : 'Create a clinic'}
      </h2>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Clinic name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500"
            placeholder="Care Plus Clinic"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Slug <span className="text-xs font-normal text-slate-400">(optional — auto from name)</span>
          </span>
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500"
            placeholder="care-plus-clinic"
          />
        </label>
      </div>

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Description</span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500"
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Address</span>
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Contact number</span>
          <input
            value={contactNumber}
            onChange={(e) => setContactNumber(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500"
          />
        </label>
      </div>

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Timezone</span>
        <input
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500"
        />
      </label>

      <fieldset className="rounded-lg border border-slate-200 p-4">
        <legend className="px-1 text-sm font-medium text-slate-700">Working days</legend>
        <div className="flex flex-wrap gap-2">
          {DAYS.map((day) => {
            const checked = workingDays.includes(day.value);
            return (
              <button
                type="button"
                key={day.value}
                onClick={() => toggleDay(day.value)}
                className={`rounded-lg border px-3 py-1.5 text-sm transition ${
                  checked
                    ? 'border-teal-500 bg-teal-50 text-teal-700'
                    : 'border-slate-300 text-slate-600'
                }`}
              >
                {day.label}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Currently: {workingDaysLabel(workingDays) || 'none selected'}
        </p>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Opening time</span>
          <input
            type="time"
            value={openingTime}
            onChange={(e) => setOpeningTime(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Closing time</span>
          <input
            type="time"
            value={closingTime}
            onChange={(e) => setClosingTime(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500"
          />
        </label>
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-700 disabled:opacity-50"
        >
          {submitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
