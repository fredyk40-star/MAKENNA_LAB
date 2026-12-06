import "@/lib/db/env";

import { seedExpandedSubjectLessons } from "@/lib/db/expanded-lessons";

async function main() {
  const result = await seedExpandedSubjectLessons();
  console.log(
    `Expanded lessons seeded: ${result.lessonsSeeded} lessons, ${result.sectionsSeeded} sections, ${result.exercisesSeeded} exercises, ${result.objectivesSeeded} objectives, ${result.mappingsSeeded} curriculum mappings.`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Expanded lessons seed failed:", error);
    process.exit(1);
  });
