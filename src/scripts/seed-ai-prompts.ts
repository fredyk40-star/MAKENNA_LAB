import "../lib/db/env";

import { seedAiPrompts } from "@/lib/db/ai-prompts";

async function main() {
  const result = await seedAiPrompts();
  console.log(`AI prompt versions ensured: ${result.ensured}`);
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error("AI prompt seed failed:", error);
    process.exit(1);
  },
);
