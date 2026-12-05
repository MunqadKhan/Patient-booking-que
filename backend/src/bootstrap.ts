import { createApp } from './app.js';
import { appConfig } from './config/env.js';

async function main(): Promise<void> {
  const app = await createApp();

  const server = app.listen(appConfig.port, () => {
    console.log(`[clinicflow-backend] listening on http://localhost:${appConfig.port}`);
    console.log(`[clinicflow-backend] env: ${appConfig.nodeEnv}`);
  });

  function shutdown(signal: string): void {
    console.log(`[clinicflow-backend] received ${signal}, shutting down`);
    server.close(() => process.exit(0));
    // Force-exit if connections do not drain in time.
    setTimeout(() => process.exit(1), 5000).unref();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err: unknown) => {
  console.error('[clinicflow-backend] failed to start:', err);
  process.exit(1);
});
