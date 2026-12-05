import { useEffect, useState } from 'react';

type HealthState = 'loading' | 'ok' | 'error';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1';

/**
 * Application shell. The health check below calls the real backend over HTTP
 * so the shell exercises the actual API contract instead of showing static
 * decoration.
 */
export default function App() {
  const [health, setHealth] = useState<HealthState>('loading');

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    fetch(`${API_BASE_URL}/health`, { signal: controller.signal })
      .then((response) => {
        if (!cancelled && response.ok) {
          setHealth('ok');
        } else if (!cancelled) {
          setHealth('error');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHealth('error');
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-4 bg-slate-50 p-6 text-center">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-600 font-bold text-white">
          CF
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">ClinicFlow</h1>
      </div>
      <p className="max-w-md text-sm text-slate-600">
        Multi-clinic digital token and appointment management platform.
      </p>
      <div
        className={`rounded-lg border px-4 py-2 text-sm font-medium ${
          health === 'ok'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
            : health === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-slate-200 bg-white text-slate-500'
        }`}
      >
        Backend {health === 'loading' ? 'health: checking...' : health === 'ok' ? 'connected' : 'unreachable'}
      </div>
    </main>
  );
}
