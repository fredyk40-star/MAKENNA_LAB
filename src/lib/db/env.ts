/**
 * Loads `.env` into `process.env` for standalone database scripts (tsx).
 * drizzle-kit loads `.env` itself; Node does not, so scripts import this first.
 * If `.env` is absent, an externally supplied environment is used as-is.
 */
try {
  process.loadEnvFile();
} catch {
  // Environment variables may already be provided by the deployment platform.
}
