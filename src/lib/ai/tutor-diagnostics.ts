export type TutorFailureStage = "generation" | "moderation";

export type TutorProviderFailure = {
  provider?: unknown;
  status?: unknown;
  details?: unknown;
};

const PROVIDERS = new Set(["gemini", "groq", "makenna"]);
const SAFE_DETAILS = new Set([
  "timeout",
  "network_error",
  "invalid_json_envelope",
  "empty_response",
  "invalid_json_output",
  "invalid_output",
  "provider_error_object",
]);

export function tutorFailureDiagnostic(
  stage: TutorFailureStage,
  failure: TutorProviderFailure,
): string {
  const provider =
    typeof failure.provider === "string" && PROVIDERS.has(failure.provider)
      ? failure.provider
      : "unknown";
  const status =
    typeof failure.status === "number" &&
    Number.isInteger(failure.status) &&
    failure.status >= 100 &&
    failure.status <= 599
      ? String(failure.status)
      : "none";
  const details = typeof failure.details === "string" ? failure.details : "";
  const safeDetail = /^http_[1-5]\d{2}$/.test(details)
    ? "http_response"
    : SAFE_DETAILS.has(details)
      ? details
      : details.startsWith("blocked_")
        ? "blocked_response"
        : "provider_error";

  return `stage=${stage};provider=${provider};status=${status};detail=${safeDetail}`;
}
