import "./env";

import { eq, sql } from "drizzle-orm";

import { db } from "./index";
import { classes, educationLevels } from "./schema/curriculum";
import { permissionDefinitions, rolePermissions } from "./schema/developer";
import { games } from "./schema/gamification";
import { roles } from "./schema/identity";
import { portedGameRows, shouldSeedPortedGames } from "@/lib/games/ported";
import { seedStudentCatalog } from "./student-catalog";
import { seedAlphabetContent } from "./alphabet-seed";

/**
 * Database seed script.
 *
 * Seeds foundational identity records and the student learning catalog.
 * Run with: npm run db:seed
 */

const roleSeeds = [
  { code: "parent", name: "Parent", description: "Parent / guardian account" },
  { code: "child", name: "Child", description: "Child learner account" },
  { code: "admin", name: "Admin", description: "Administrator account" },
  { code: "teacher", name: "Teacher", description: "School teacher with class-level read access" },
  { code: "super_admin", name: "Super Admin", description: "Developer administrator with full access" },
];

const permissionSeeds = [
  { code: "developer.dashboard.read", name: "View developer dashboard" },
  { code: "developer.users.read", name: "View parent accounts" },
  { code: "developer.users.write", name: "Manage parent accounts" },
  { code: "developer.students.read", name: "View student profiles" },
  { code: "developer.students.write", name: "Manage student profiles" },
  { code: "developer.content.read", name: "View learning content" },
  { code: "developer.content.write", name: "Manage learning content" },
  { code: "developer.ai.read", name: "View AI operations" },
  { code: "developer.ai.write", name: "Manage AI operations" },
  { code: "developer.analytics.read", name: "View platform analytics" },
  { code: "developer.audit.read", name: "View audit logs" },
  { code: "developer.notifications.write", name: "Manage announcements and notifications" },
  { code: "developer.roles.write", name: "Manage roles and permissions" },
  { code: "developer.settings.write", name: "Manage system settings" },
] as const;

const educationLevelSeeds = [
  { code: "kindergarten", name: "Kindergarten", displayOrder: 1 },
  { code: "primary", name: "Primary School", displayOrder: 2 },
  { code: "jhs", name: "Junior High School", displayOrder: 3 },
];

const classSeeds = [
  { code: "kg1", name: "KG1", level: "kindergarten", minAge: 4, maxAge: 5 },
  { code: "kg2", name: "KG2", level: "kindergarten", minAge: 5, maxAge: 6 },
  { code: "basic1", name: "Basic 1", level: "primary", minAge: 6, maxAge: 7 },
  { code: "basic2", name: "Basic 2", level: "primary", minAge: 7, maxAge: 8 },
  { code: "basic3", name: "Basic 3", level: "primary", minAge: 8, maxAge: 9 },
  { code: "basic4", name: "Basic 4", level: "primary", minAge: 9, maxAge: 10 },
  { code: "basic5", name: "Basic 5", level: "primary", minAge: 10, maxAge: 11 },
  { code: "basic6", name: "Basic 6", level: "primary", minAge: 11, maxAge: 12 },
  { code: "jhs1", name: "JHS 1", level: "jhs", minAge: 12, maxAge: 13 },
  { code: "jhs2", name: "JHS 2", level: "jhs", minAge: 13, maxAge: 14 },
  { code: "jhs3", name: "JHS 3", level: "jhs", minAge: 14, maxAge: 15 },
] as const;

async function seed() {
  await db.transaction(async (tx) => {
    await tx
      .insert(roles)
      .values(
        roleSeeds.map((role) => ({
          code: role.code,
          name: role.name,
          description: role.description,
        })),
      )
      .onDuplicateKeyUpdate({ set: { id: sql`id` } });

    await tx
      .insert(educationLevels)
      .values(
        educationLevelSeeds.map((level) => ({
          code: level.code,
          name: level.name,
          displayOrder: level.displayOrder,
        })),
      )
      .onDuplicateKeyUpdate({
        set: {
          id: sql`id`,
          name: sql`values(name)`,
          displayOrder: sql`values(display_order)`,
        },
      });

    const levelRows = await tx
      .select({ id: educationLevels.id, code: educationLevels.code })
      .from(educationLevels);
    const levelIds = new Map(levelRows.map((level) => [level.code, level.id]));
    await tx
      .insert(classes)
      .values(
        classSeeds.map((schoolClass) => ({
          id: `class-${schoolClass.code}`,
          code: schoolClass.code,
          name: schoolClass.name,
          educationLevelId: levelIds.get(schoolClass.level)!,
          minAge: schoolClass.minAge,
          maxAge: schoolClass.maxAge,
        })),
      )
      .onDuplicateKeyUpdate({
        set: {
          id: sql`id`,
          name: sql`values(name)`,
          educationLevelId: sql`values(education_level_id)`,
          minAge: sql`values(min_age)`,
          maxAge: sql`values(max_age)`,
        },
      });

    await tx
      .insert(permissionDefinitions)
      .values(
        permissionSeeds.map((permission) => ({
          id: `perm-${permission.code.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`,
          code: permission.code,
          name: permission.name,
          description: `Allows ${permission.name.toLowerCase()} in the developer portal.`,
        })),
      )
      .onDuplicateKeyUpdate({ set: { id: sql`id` } });

    const [superAdminRole] = await tx
      .select({ id: roles.id })
      .from(roles)
      .where(eq(roles.code, "super_admin"))
      .limit(1);

    if (superAdminRole) {
      await tx
        .insert(rolePermissions)
        .values(
          permissionSeeds.map((permission) => ({
            roleId: superAdminRole.id,
            permissionCode: permission.code,
          })),
        )
        .onDuplicateKeyUpdate({ set: { permissionCode: sql`permission_code` } });
    }
  });

  await seedStudentCatalog();
  await seedAlphabetContent();

  if (shouldSeedPortedGames()) {
    await db
      .insert(games)
      .values(portedGameRows())
      .onDuplicateKeyUpdate({
        set: {
          title: sql`values(title)`,
          description: sql`values(description)`,
          rewardXp: sql`values(reward_xp)`,
          gameType: sql`values(game_type)`,
          minAge: sql`values(min_age)`,
          maxAge: sql`values(max_age)`,
          displayOrder: sql`values(display_order)`,
          isActive: sql`values(is_active)`,
          instructions: sql`values(instructions)`,
          config: sql`values(config)`,
        },
      });
  }

  console.log("Database seeded successfully.");
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Database seed failed:", error);
    process.exit(1);
  });
