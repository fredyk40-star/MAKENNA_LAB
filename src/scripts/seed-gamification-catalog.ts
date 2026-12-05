import "../lib/db/env";

import { seedGamificationCatalog } from "@/lib/db/student-catalog";

seedGamificationCatalog()
  .then(() => {
    console.log("Gamification catalog seeded successfully.");
    process.exit(0);
  })
  .catch((error) => {
    console.error("Gamification catalog seeding failed.", error);
    process.exit(1);
  });
