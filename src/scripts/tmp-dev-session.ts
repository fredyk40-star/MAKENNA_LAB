import "../lib/db/env";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { roles, userRoles, users } from "@/lib/db/schema";
import { createSession } from "@/lib/auth/session";

async function main() {
  const rows = await db
    .select({ id: users.id, email: users.email, status: users.status })
    .from(users)
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(eq(roles.code, "super_admin"))
    .limit(5);
  console.log(rows);
  if (rows[0]) {
    const session = await createSession(rows[0].id, {}, { mfaVerified: true });
    console.log(`TOKEN=${session.token}`);
  }
  process.exit(0);
}

void main();
