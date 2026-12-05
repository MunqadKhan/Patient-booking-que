import 'express-session';

/**
 * Type augmentation: our sessions carry the authenticated user id and the
 * CSRF token. Kept in one place so every module sees the same shape.
 */
declare module 'express-session' {
  interface SessionData {
    userId?: string;
    csrfToken?: string;
  }
}
