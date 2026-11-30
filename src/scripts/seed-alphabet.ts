import "../lib/db/env";

import { seedAlphabetContent } from "@/lib/db/alphabet-seed";

async function main() {
  const result = await seedAlphabetContent();
  console.log(
    `Alphabet seeded: ${result.lettersCreated} letter(s) and ${result.examplesCreated} example(s) created.`,
  );
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error("Alphabet seed failed:", error);
    process.exit(1);
  },
);
