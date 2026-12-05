import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Load .env only when it exists. On Vercel the env vars are injected by the
// platform, so dotenv is a no-op there; locally it reads backend/.env.
try {
  dotenv.config({
    path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env'),
  });
} catch {
  // A missing/unreadable .env is not fatal — platform-injected vars still apply.
}

/**
 * Environment validation.
 *
 * IMPORTANT: this module must NEVER throw at import time. Vercel's `node`
 * framework evaluates the entry module when the function loads; any throw here
 * (e.g. a missing env var) crashes the whole function before any route or
 * error handler can run, producing a generic 500 FUNCTION_INVOCATION_FAILED.
 * Instead we record what is missing and let createApp() decide how to respond
 * (health check still answers, missing config is surfaced as a JSON error).
 */
function read(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() !== '' ? value : undefined;
}

/** Throws only when called — used by callers that genuinely require the value. */
export function requireEnv(name: string): string {
  const value = read(name);
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}.`);
  }
  return value;
}

export interface AppConfig {
  nodeEnv: string;
  port: number;
  frontendUrl: string;
  sessionSecret: string;
  notificationMode: string;
  emailMode: string;
  paymentMode: string;
  databaseUrl: string;
}

const missing: string[] = [];

function checked(name: string, fallback?: string): string {
  const value = read(name);
  if (!value && !fallback) missing.push(name);
  return value ?? fallback ?? '';
}

/**
 * Always constructs successfully. Fields that are missing are recorded in
 * `missingEnvVars` so the app can report them as a JSON error instead of
 * crashing at module load.
 */
export const appConfig: AppConfig = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  frontendUrl: checked('FRONTEND_URL'),
  sessionSecret: checked('SESSION_SECRET'),
  notificationMode: process.env.NOTIFICATION_MODE ?? 'mock',
  emailMode: process.env.EMAIL_MODE ?? 'mock',
  paymentMode: process.env.PAYMENT_MODE ?? 'mock',
  databaseUrl: checked('DATABASE_URL'),
};

/** Names of required env vars that were absent at load time. */
export const missingEnvVars: string[] = missing;

/**
 * Supabase credentials are validated lazily: they are required as soon as the
 * database module is initialized, but the skeleton server (and its health
 * check) can still start before a Supabase project has been provisioned.
 */
export function getSupabaseConfig(): { url: string; serviceRoleKey: string } {
  return {
    url: requireEnv('SUPABASE_URL'),
    serviceRoleKey: requireEnv('SUPABASE_SERVICE_ROLE_KEY'),
  };
}
