import type { users } from "@/lib/db/schema";

/**
 * Data transfer object for user data. Password hashes, PIN hashes and token
 * hashes are deliberately excluded and can never reach a client component.
 */
export type PublicUser = {
  id: string;
  fullName: string | null;
  email: string;
  status: string;
  emailVerified: boolean;
  roles: string[];
};

type UserRow = typeof users.$inferSelect;

export function toPublicUser(user: UserRow, roleCodes: string[] = []): PublicUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    status: user.status,
    emailVerified: user.emailVerifiedAt !== null,
    roles: roleCodes,
  };
}
