/**
 * VAPID key rotation helpers.
 *
 * Every push subscription is bound to the application server key the browser
 * used when it subscribed. If the server rotates VAPID keys, deliveries signed
 * with the new key fail with 401/403 for old subscriptions, so we tag each
 * subscription with the public key fingerprint and treat mismatches as stale.
 */

export function isStaleVapidKeyVersion(
  stored: string | null | undefined,
  current: string | null | undefined,
): boolean {
  // A missing value on either side means "unknown" (legacy rows or push not
  // configured). In that case we keep trying rather than deleting data.
  if (!stored || !current) return false;
  return stored !== current;
}
