const SENSITIVE_KEY = /password|secret|token|hash|apikey|api_key|authorization/i;
// "pin" appears inside ordinary words such as "mapping"; only redact the
// standalone/camel-case key forms used by auth fields.
const SENSITIVE_PIN = /[Pp]in(?=$|Hash|[A-Z]|_)/;

/** Removes secrets from developer audit detail payloads before storage. */
export function redactAuditDetails(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactAuditDetails);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        SENSITIVE_KEY.test(key) || SENSITIVE_PIN.test(key)
          ? "[redacted]"
          : redactAuditDetails(item),
      ]),
    );
  }
  return value;
}
