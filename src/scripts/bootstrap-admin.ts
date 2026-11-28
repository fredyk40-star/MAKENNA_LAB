import "../lib/db/env";

import { bootstrapAdmin } from "@/lib/auth/bootstrap-admin";

/**
 * Operator-only CLI:
 *   ADMIN_BOOTSTRAP_TOKEN=<secret> npm run admin:bootstrap -- <email> <password> "<full name>"
 *
 * Never expose this as an HTTP endpoint. Use a long random token from a secret
 * manager and rotate it after provisioning.
 */
async function main() {
  const [email, password, ...nameParts] = process.argv.slice(2);
  const fullName = nameParts.join(" ").trim();
  const bootstrapToken = process.env.ADMIN_BOOTSTRAP_TOKEN ?? "";

  if (!email || !password || !fullName) {
    console.error(
      'Usage: ADMIN_BOOTSTRAP_TOKEN=<secret> npm run admin:bootstrap -- <email> <password> "<full name>"',
    );
    process.exit(1);
  }

  const admin = await bootstrapAdmin({ bootstrapToken, email, password, fullName });
  console.log(`Administrator provisioned: ${admin.email}`);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(
      "Administrator bootstrap failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    process.exit(1);
  });
