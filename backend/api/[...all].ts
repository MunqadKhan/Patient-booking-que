/**
 * Vercel serverless function entrypoint — catch-all route.
 *
 * Every request to this backend hits this function (the `[...all]` catch-all
 * matches all paths). It lazily builds the Express app via a *dynamic* import
 * wrapped in try/catch: if any module in the import chain fails to load at
 * runtime, the real error message is returned as JSON instead of Vercel's
 * generic FUNCTION_INVOCATION_FAILED crash page. This is the most reliable
 * deployment pattern for an Express app on Vercel and doubles as a diagnostic.
 *
 * The app is created once per cold start and cached for subsequent requests.
 */

type Handler = (req: unknown, res: {
  status: (code: number) => { json: (body: unknown) => void };
  headersSent: boolean;
}) => void;

let _app: { (req: unknown, res: unknown): void } | null = null;

async function getApp(): Promise<{ (req: unknown, res: unknown): void }> {
  if (!_app) {
    // Dynamic import: if any transitive import fails, the error is caught below
    // and returned as a JSON response instead of crashing the function.
    const { createApp } = await import('../src/app.js');
    _app = createApp();
  }
  return _app;
}

export default async function handler(req: unknown, res: {
  status: (code: number) => { json: (body: unknown) => void };
  headersSent: boolean;
}): Promise<void> {
  try {
    const app = await getApp();
    app(req, res);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[clinicflow-backend] handler error:', message);
    if (!res.headersSent) {
      res.status(500).json({ error: { code: 'HANDLER_ERROR', message } });
    }
  }
}
