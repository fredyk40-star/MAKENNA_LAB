import "./env";

import { eq, sql } from "drizzle-orm";

import { db } from "./index";
import { educationLevels } from "./schema/curriculum";
import { permissionDefinitions, rolePermissions } from "./schema/developer";
import { roles } from "./schema/identity";
import { seedStudentCatalog } from "./student-catalog";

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
  { code: "primary", name: "Primary School", displayOrder: 1 },
  { code: "jhs", name: "Junior High School", displayOrder: 2 },
  { code: "shs", name: "Senior High School", displayOrder: 3 },
];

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
      .onDuplicateKeyUpdate({ set: { id: sql`id` } });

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

  console.log("Database seeded successfully.");
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Database seed failed:", error);
    process.exit(1);
  });
