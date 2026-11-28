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
      method: "POST" | "PATCH" | "DELETE" = "POST",
    ): Promise<AuthResponse> => {
      if (!csrfToken) {
        return { ok: false, error: { code: "csrf_unavailable", message: "Security token not ready. Please retry." } };
      }
      const response = await fetch(url, {
        method,
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify(body),
      });
      const data = (await response.json()) as AuthResponse;
      return { ...data, ok: response.ok && data.ok !== false };
    },
    [csrfToken],
  );

  const post = useCallback(
    (url: string, body: Record<string, unknown>) => send(url, body, "POST"),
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

  return { post, patch, del, csrfToken, ready: csrfToken !== null, csrfError };
}
