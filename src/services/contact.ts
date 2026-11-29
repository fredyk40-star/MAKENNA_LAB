import "server-only";

import { and, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { notifications, roles, systemSettings, userRoles, users } from "@/lib/db/schema";
import type { ContactInput } from "@/lib/validation/contact";
import { sendContactMessageEmail } from "@/services/email";
import { sendPushToUsers } from "@/services/push";

const DEFAULT_OFFICE_EMAIL = "hello@makenna.lab";

/**
 * Stores contact messages where developers already review notifications and
 * forwards a copy to the configured office mailbox. Email failures never lose
 * the stored message or fail the public request.
 */
export async function submitContactMessage(input: ContactInput): Promise<{
  ok: true;
  stored: number;
  delivered: boolean;
}> {
  const [setting] = await db
    .select({ value: systemSettings.value })
    .from(systemSettings)
    .where(eq(systemSettings.key, "support_email"))
    .limit(1);

  const officeEmail =
    process.env.CONTACT_TO_EMAIL?.trim() || setting?.value?.trim() || DEFAULT_OFFICE_EMAIL;

  const recipients = await db
    .select({ id: users.id })
    .from(users)
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(and(eq(users.status, "active"), eq(roles.code, "super_admin")));

  const recipientIds = [...new Set(recipients.map((row) => row.id))];
  const body = [
    `From: ${input.name} <${input.email}>`,
    `Topic: ${input.topic}`,
    "",
    input.message,
  ].join("\n");

  if (recipientIds.length) {
    for (let index = 0; index < recipientIds.length; index += 100) {
      await db.insert(notifications).values(
        recipientIds.slice(index, index + 100).map((userId) => ({
          userId,
          type: "contact",
          title: `Contact form: ${input.topic}`,
          body,
          read: false,
        })),
      );
    }
    void sendPushToUsers(recipientIds, {
      title: `Contact form: ${input.topic}`,
      body: input.message.slice(0, 120),
      url: "/developer/notifications",
      tag: "contact",
    }).catch(() => undefined);
  }

  let delivered = false;
  try {
    const result = await sendContactMessageEmail({ ...input, to: officeEmail });
    delivered = result.delivered;
  } catch (error) {
    console.error("[contact] office email could not be delivered", error);
  }

  return { ok: true, stored: recipientIds.length, delivered };
}
