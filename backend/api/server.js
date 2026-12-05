// Vercel serverless function entrypoint.
// Serves the compiled Express app (dist/app.js) for all routes.
import { createApp } from '../dist/app.js';

export default createApp();
