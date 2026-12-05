import { api } from '../../lib/api';

/** Clinic data returned by the backend (mirrors ClinicPublic). */
export interface Clinic {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  address: string | null;
  contactNumber: string | null;
  timezone: string;
  status: string;
  bookingEnabled: boolean;
  workingDays: number[];
  openingTime: string;
  closingTime: string;
  ownerId: string | null;
  createdAt: string;
}

export interface ClinicInput {
  name: string;
  slug?: string;
  description?: string | null;
  address?: string | null;
  contactNumber?: string | null;
  timezone?: string;
  workingDays?: number[];
  openingTime?: string;
  closingTime?: string;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function workingDaysLabel(days: number[]): string {
  return days
    .slice()
    .sort((a, b) => a - b)
    .map((d) => DAY_NAMES[d] ?? String(d))
    .join(', ');
}

export function timeToDisplay(time: string): string {
  // "09:00:00" -> "09:00"
  return time.slice(0, 5);
}

/** Clinic API client — all calls carry the session cookie + CSRF token. */
export const clinicsApi = {
  list: () => api.get<{ clinics: Clinic[] }>('/clinics'),
  getById: (id: string) => api.get<{ clinic: Clinic }>(`/clinics/${id}`),
  getBySlug: (slug: string) => api.get<{ clinic: Clinic }>(`/clinics/slug/${slug}`),
  create: (input: ClinicInput) => api.post<{ clinic: Clinic }>('/clinics', input),
  update: (id: string, input: Partial<ClinicInput>) =>
    api.patch<{ clinic: Clinic }>(`/clinics/${id}`, input),
  setStatus: (id: string, status: string) =>
    api.patch<{ clinic: Clinic }>(`/clinics/${id}/status`, { status }),
};
