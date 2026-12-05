import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env') });

/**
 * Environment validation. The server refuses to start unless the required
 * variables are present, so configuration errors surface immediately instead
 * of at request time.
 */
function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(
      `Missing required environment variable: ${name}. Copy .env.example to .env and fill it in.`,
    );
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

export const appConfig: AppConfig = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  frontendUrl: required('FRONTEND_URL'),
  sessionSecret: required('SESSION_SECRET'),
  notificationMode: process.env.NOTIFICATION_MODE ?? 'mock',
  emailMode: process.env.EMAIL_MODE ?? 'mock',
  paymentMode: process.env.PAYMENT_MODE ?? 'mock',
  databaseUrl: required('DATABASE_URL'),
};

/**
 * Supabase credentials are validated lazily: they are required as soon as the
 * database module is initialized, but the skeleton server (and its health
 * check) can still start before a Supabase project has been provisioned.
 */
export function getSupabaseConfig(): { url: string; serviceRoleKey: string } {
  return {
    url: required('SUPABASE_URL'),
    serviceRoleKey: required('SUPABASE_SERVICE_ROLE_KEY'),
  };
}
