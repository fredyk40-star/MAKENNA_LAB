import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { AuthError } from "@/lib/auth/errors";

/**
 * Server-only Supabase client for the student self-signup database.
 *
 * Uses the service-role key, so this module must never be imported from a
 * client component. RLS is enabled on the signup tables with no public
 * policies, which makes this key the only way in.
 */

let cached: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}

export function getSupabaseAdmin(): SupabaseClient {
  if (cached) return cached;

  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !key) {
    throw new AuthError(
      "not_configured",
      "Student self-signup is not configured yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server.",
    );
  }

  // PostgREST rejects request paths with stray slashes, and the Supabase client
  // appends its own service prefix (`/rest/v1`). A stored value that already ends
  // with that prefix produces doubled paths such as
  // `…/supabase.co/rest/v1/rest/v1/student_accounts`, which PostgREST rejects
  // with PGRST125 "Invalid path specified in request URL".
  const baseUrl = url
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/(rest|auth|storage|realtime|functions)\/v\d+$/i, "");

  cached = createClient(baseUrl, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: { "X-Client-Info": "makenna-lab-student-signup" },
    },
  });

  return cached;
}
