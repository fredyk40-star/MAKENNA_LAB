import "../lib/db/env";

import { up } from "@/migrations/20231130_abc_alphabet";

async function main() {
  await up();
  console.log("Alphabet tables are applied.");
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error("Alphabet migration failed:", error);
    process.exit(1);
  },
);
