"use client";

import { useCallback, useEffect, useState } from "react";
import type { z } from "zod";

import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { ChildActivitySessionId } from "@/lib/child-activity-sessions";

type SessionPhase = "loading" | "prompt" | "ready" | "complete";

type SessionResponse = {
  ok?: boolean;
  session?: { state?: unknown } | null;
  error?: { message?: string };
};

export function useChildActivitySession<T>(
  activityId: ChildActivitySessionId,
  stateSchema: z.ZodType<T>,
) {
  const { patch, del } = useAuthFetch();
  const [phase, setPhase] = useState<SessionPhase>("loading");
  const [savedState, setSavedState] = useState<T | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/child/activity-sessions?activityId=${encodeURIComponent(activityId)}`, {
      cache: "no-store",
      credentials: "include",
    })
      .then(async (response) => {
        const data = (await response.json()) as SessionResponse;
        if (!response.ok || data.ok === false) {
          throw new Error(data.error?.message ?? "Could not check for saved activity.");
        }
        return data;
      })
      .then((data) => {
        if (!active) return;
        const parsed = data.session?.state === undefined
          ? null
          : stateSchema.safeParse(data.session.state);
        if (parsed && !parsed.success) {
          setMessage("Your saved activity could not be restored. You can start a new one.");
          setPhase("ready");
          return;
        }
        if (parsed?.success) {
          setSavedState(parsed.data);
          setPhase("prompt");
        } else {
          setPhase("ready");
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        setMessage(error instanceof Error ? error.message : "Could not check for saved activity.");
        setPhase("ready");
      });

    return () => {
      active = false;
    };
  }, [activityId, stateSchema]);

  const continueSession = useCallback((restore: (state: T) => void) => {
    if (savedState !== null) restore(savedState);
    setSavedState(null);
    setPhase("ready");
    setMessage("");
  }, [savedState]);

  const startFresh = useCallback(async () => {
    setBusy(true);
    try {
      const result = await del("/api/child/activity-sessions", { activityId });
      if (!result.ok) {
        setMessage(result.error?.message ?? "Could not clear the saved activity. Your new work will replace it when saved.");
      } else {
        setMessage("");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not clear the saved activity.");
    } finally {
      setBusy(false);
    }
    setSavedState(null);
    setPhase("ready");
  }, [activityId, del]);

  const save = useCallback(async (state: T) => {
    if (phase !== "ready") return;
    try {
      const result = await patch("/api/child/activity-sessions", { activityId, state });
      setMessage(
        result.ok
          ? "Progress saved. You can continue later."
          : result.error?.message ?? "Your activity could not be saved right now.",
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Your activity could not be saved right now.");
    }
  }, [activityId, patch, phase]);

  const complete = useCallback(async () => {
    setPhase("complete");
    setSavedState(null);
    try {
      const result = await del("/api/child/activity-sessions", { activityId });
      setMessage(
        result.ok
          ? ""
          : result.error?.message ?? "Your finished activity could not be cleared from saved sessions.",
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Your finished activity could not be cleared from saved sessions.");
    }
  }, [activityId, del]);

  const allowSaving = useCallback(() => {
    setPhase("ready");
    setMessage("");
  }, []);

  return {
    loading: phase === "loading",
    hasSavedSession: phase === "prompt" && savedState !== null,
    savedState,
    canSave: phase === "ready",
    busy,
    message,
    continueSession,
    startFresh,
    save,
    complete,
    allowSaving,
  };
}
