import "../lib/db/env";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { classes, roles, teacherClassLinks, userRoles, users } from "@/lib/db/schema";
import { hashPassword } from "@/lib/security/password";

/**
 * Provisions a teacher account and links it to school classes.
 *
 * Usage:
 *   npm run teacher:create -- --email=ama@school.edu.gh --name="Ama Mensah" \
 *     --password="a long unique password" --classes=basic4,basic5
 *
 * Teacher accounts are created out-of-band by an operator; there is no public
 * teacher registration. The account is active and email-verified immediately
 * because the operator has already vetted the person.
 */

function arg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const match = process.argv.find((value) => value.startsWith(prefix));
  return match?.slice(prefix.length);
}

async function main() {
  const email = arg("email")?.trim().toLowerCase();
  const name = arg("name")?.trim();
  const password = arg("password");
  const classCodes = (arg("classes") ?? "")
    .split(",")
    .map((code) => code.trim().toLowerCase())
    .filter(Boolean);

  if (!email || !name || !password) {
    throw new Error('Missing arguments. Use --email= --name= --password= [--classes=basic4,basic5]');
  }
  if (password.length < 12) {
    throw new Error("Choose a teacher password with at least 12 characters.");
  }

  const [teacherRole] = await db.select({ id: roles.id }).from(roles).where(eq(roles.code, "teacher")).limit(1);
  if (!teacherRole) {
    throw new Error("Teacher role is missing. Run npm run db:seed first.");
  }

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) {
    throw new Error(`An account already exists for ${email}.`);
  }

  const passwordHash = await hashPassword(password);
  const created = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(users)
      .values({
        email,
        passwordHash,
        fullName: name,
        status: "active",
        emailVerifiedAt: new Date(),
      })
      .$returningId();
    await tx.insert(userRoles).values({ userId: inserted.id, roleId: teacherRole.id });
    return inserted;
  });

  const linked: string[] = [];
  for (const code of classCodes) {
    const [schoolClass] = await db
      .select({ id: classes.id, name: classes.name })
      .from(classes)
      .where(eq(classes.code, code))
      .limit(1);
    if (!schoolClass) {
      console.warn(`⚠  Unknown class code: ${code}`);
      continue;
    }
    await db.insert(teacherClassLinks).values({ userId: created.id, classId: schoolClass.id });
    linked.push(schoolClass.name);
  }

  console.log(`✅ Teacher created: ${name} <${email}>`);
  console.log(linked.length ? `Linked classes: ${linked.join(", ")}` : "No classes linked yet.");
  console.log("Classroom: /teacher/login");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Teacher provisioning failed:", error instanceof Error ? error.message : error);
    process.exit(1);
  });
