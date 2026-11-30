import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { systemSettings } from "@/lib/db/schema";

/**
 * Platform-wide maintenance mode.
 *
 * The flag lives in `system_settings` so it survives a database reset and can
 * be toggled from the developer portal. Reads are cached for a few seconds so
 * the proxy does not hit the database on every protected request.
 */

export const MAINTENANCE_MODE_KEY = "maintenance_mode";
export const MAINTENANCE_MESSAGE_KEY = "maintenance_message";

export const DEFAULT_MAINTENANCE_MESSAGE =
  "MAKENNA LAB is having a quick tune-up. Please check back in a few minutes.";

// Short enough that a toggle or reset takes effect almost immediately, long
// enough to keep the proxy off the database on bursts of requests.
const CACHE_TTL_MS = 2_000;

let cache: { value: MaintenanceState; expiresAt: number } | null = null;

export type MaintenanceState = {
  enabled: boolean;
  message: string;
};

/** Clears the short-lived cache after a setting is changed. */
export function invalidateMaintenanceCache(): void {
  cache = null;
}

/**
 * Returns the current maintenance state. Any database failure fails open so a
 * connection problem never hides the whole app behind a maintenance page.
 */
export async function getMaintenanceState(): Promise<MaintenanceState> {
  const now = Date.now();
  if (cache && cache.expiresAt > now) {
    return cache.value;
  }

  try {
    const rows = await db
      .select({ key: systemSettings.key, value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, MAINTENANCE_MODE_KEY));
    const messageRows = await db
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, MAINTENANCE_MESSAGE_KEY));

    const state: MaintenanceState = {
      enabled: rows[0]?.value === "on",
      message: messageRows[0]?.value?.trim() || DEFAULT_MAINTENANCE_MESSAGE,
    };
    cache = { value: state, expiresAt: now + CACHE_TTL_MS };
    return state;
  } catch {
    return { enabled: false, message: DEFAULT_MAINTENANCE_MESSAGE };
  }
}
