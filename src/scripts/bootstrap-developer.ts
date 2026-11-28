import "../lib/db/env";

import { bootstrapDeveloper } from "@/services/developer-auth";

/**
 * Operator-only CLI that emails a one-time setup link to a super administrator.
 * No password, setup token or MFA secret is ever printed.
 *
 *   ADMIN_BOOTSTRAP_TOKEN=<secret> npm run admin:bootstrap:developer -- <email> "<full name>"
 */
async function main() {
  const [emailArg, ...nameParts] = process.argv.slice(2);
  const email = emailArg ?? process.env.DEVELOPER_EMAIL ?? "addaifrederick72@gmail.com";
  const fullName = nameParts.join(" ").trim() || process.env.DEVELOPER_FULL_NAME || "Addai Frederick";
  const bootstrapToken = process.env.ADMIN_BOOTSTRAP_TOKEN ?? "";

  if (!bootstrapToken) {
    console.error("ADMIN_BOOTSTRAP_TOKEN must be set before provisioning a developer account.");
    process.exit(1);
  }

  const admin = await bootstrapDeveloper({ bootstrapToken, email, fullName });
  console.log(
    `Developer setup email ${admin.emailDelivered ? "sent" : "prepared"} for ${admin.email}.`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(
      "Developer bootstrap failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    process.exit(1);
  });
