import "server-only";

import { and, eq } from "drizzle-orm";

import {
  resolveChildTheme,
  type ChildThemeId,
  type ChildCustomizationInput,
} from "@/lib/child-customization";
import { db } from "@/lib/db";
import { childPreferences, children } from "@/lib/db/schema";

const CHILD_THEME_PREFERENCE_KEY = "theme";

export type ChildCustomization = {
  avatarId: string;
  theme: ChildThemeId;
  firstName: string;
};

export async function getChildCustomization(childId: string): Promise<ChildCustomization | null> {
  const [[child], [themePreference]] = await Promise.all([
    db
      .select({ firstName: children.firstName, avatarId: children.avatarId })
      .from(children)
      .where(eq(children.id, childId))
      .limit(1),
    db
      .select({ value: childPreferences.value })
      .from(childPreferences)
      .where(and(
        eq(childPreferences.childId, childId),
        eq(childPreferences.key, CHILD_THEME_PREFERENCE_KEY),
      ))
      .limit(1),
  ]);

  if (!child) return null;

  return {
    ...child,
    theme: resolveChildTheme(themePreference?.value),
  };
}

export async function updateChildCustomization(
  childId: string,
  input: ChildCustomizationInput,
): Promise<void> {
  if (input.avatarId !== undefined) {
    await db
      .update(children)
      .set({ avatarId: input.avatarId, updatedAt: new Date() })
      .where(eq(children.id, childId));
  }

  if (input.theme !== undefined) {
    await db
      .insert(childPreferences)
      .values({
        childId,
        key: CHILD_THEME_PREFERENCE_KEY,
        value: input.theme,
      })
      .onDuplicateKeyUpdate({
        set: { value: input.theme, updatedAt: new Date() },
      });
  }
}
