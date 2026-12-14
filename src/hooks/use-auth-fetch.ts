"use client";

import { useCallback, useEffect, useState } from "react";

type AuthResponse = {
  ok: boolean;
  error?: {
    code?: string;
    message?: string;
    fields?: Record<string, string>;
  };
  [key: string]: unknown;
};

/**
 * Fetches a double-submit CSRF token, then sends JSON POSTs with that token.
 * The cookie itself is HttpOnly; the token is returned in the response body.
 */
export function useAuthFetch() {
  const [csrfToken, setCsrfToken] = useState<string | null>(null);
  const [csrfError, setCsrfError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/csrf", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { csrfToken?: string }) => {
        if (!active) return;
        if (data.csrfToken) {
          setCsrfToken(data.csrfToken);
        } else {
          setCsrfError(true);
        }
      })
      .catch(() => {
        if (active) setCsrfError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const send = useCallback(
    async (
      url: string,
      body: Record<string, unknown>,
      method: "POST" | "PUT" | "PATCH" | "DELETE" = "POST",
    ): Promise<AuthResponse> => {
      // The double-submit token rotates on every issue and the cookie is shared
      // across hook instances and tabs, so a cached token can go stale between
      // requests. Always fetch a fresh token for each mutating request.
      const csrfResponse = await fetch("/api/auth/csrf", { cache: "no-store" });
      const csrfData = (await csrfResponse.json()) as { csrfToken?: string };
      const token = csrfData.csrfToken;
      if (!token) {
        return { ok: false, error: { code: "csrf_unavailable", message: "Could not initialise the security token. Refresh the page." } };
      }
      const response = await fetch(url, {
        method,
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": token,
        },
        body: JSON.stringify(body),
      });
      const data = (await response.json()) as AuthResponse;
      return { ...data, ok: response.ok && data.ok !== false };
    },
    [],
  );

  const post = useCallback(
    (url: string, body: Record<string, unknown>) => send(url, body, "POST"),
    [send],
  );

  const upload = useCallback(
    async (url: string, body: FormData): Promise<AuthResponse> => {
      const csrfResponse = await fetch("/api/auth/csrf", { cache: "no-store" });
      const csrfData = (await csrfResponse.json()) as { csrfToken?: string };
      if (!csrfData.csrfToken) {
        return {
          ok: false,
          error: {
            code: "csrf_unavailable",
            message: "Could not initialise the security token. Refresh the page.",
          },
        };
      }

      const response = await fetch(url, {
        method: "POST",
        credentials: "include",
        headers: { "X-CSRF-Token": csrfData.csrfToken },
        body,
      });
      const data = (await response.json()) as AuthResponse;
      return { ...data, ok: response.ok && data.ok !== false };
    },
    [],
  );

  const put = useCallback(
    (url: string, body: Record<string, unknown>) => send(url, body, "PUT"),
    [send],
  );

  const patch = useCallback(
    (url: string, body: Record<string, unknown>) => send(url, body, "PATCH"),
    [send],
  );

  const del = useCallback(
    (url: string, body: Record<string, unknown> = {}) => send(url, body, "DELETE"),
    [send],
  );

  return { post, put, patch, del, upload, csrfToken, ready: csrfToken !== null, csrfError };
}
