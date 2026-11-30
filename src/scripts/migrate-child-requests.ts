import "../lib/db/env";

import { up } from "@/migrations/20261130_child_account_requests";

async function main() {
  await up();
  console.log("Child account request table is applied.");
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error("Child account request migration failed:", error);
    process.exit(1);
  },
);
