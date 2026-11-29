import { and, asc, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { permissionDefinitions, rolePermissions, roles } from "@/lib/db/schema";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { recordAdminAudit } from "@/lib/developer/audit";
import { requireDeveloperApi } from "@/lib/developer/context";
import { developerFieldErrors, idParamSchema } from "@/lib/validation/developer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

const permissionActionSchema = z.object({
  permissionCode: z.string().trim().min(1).max(100).regex(/^[a-z0-9._]+$/),
  grant: z.boolean(),
});

async function permissionCodes(roleId: string): Promise<string[]> {
  const rows = await db
    .select({ permissionCode: rolePermissions.permissionCode })
    .from(rolePermissions)
    .where(eq(rolePermissions.roleId, roleId))
    .orderBy(desc(rolePermissions.createdAt), asc(rolePermissions.permissionCode));
  return [...new Set(rows.map((row) => row.permissionCode))].sort();
}

export async function GET(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.roles.write");
    const guarded = await rateLimitGuard(request, "developer-role-permissions", 300, 60 * 1000, context.user.id);
    if (guarded) return guarded;

    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    const [role] = await db
      .select({ id: roles.id, code: roles.code, name: roles.name })
      .from(roles)
      .where(eq(roles.id, parsedParams.data.id))
      .limit(1);
    if (!role) throw new AuthError("not_found", "Role not found.");

    return NextResponse.json({
      ok: true,
      role,
      permissions: await permissionCodes(role.id),
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.roles.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-role-permissions", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    const parsed = permissionActionSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "validation_error",
            message: "Check the highlighted fields.",
            fields: developerFieldErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const [role] = await db
      .select({ id: roles.id, code: roles.code, name: roles.name })
      .from(roles)
      .where(eq(roles.id, parsedParams.data.id))
      .limit(1);
    if (!role) throw new AuthError("not_found", "Role not found.");

    const [definition] = await db
      .select({ id: permissionDefinitions.id })
      .from(permissionDefinitions)
      .where(eq(permissionDefinitions.code, parsed.data.permissionCode))
      .limit(1);
    if (!definition) {
      throw new AuthError("invalid_input", "Unknown permission code.");
    }

    const [existing] = await db
      .select({ id: rolePermissions.id })
      .from(rolePermissions)
      .where(
        and(
          eq(rolePermissions.roleId, role.id),
          eq(rolePermissions.permissionCode, parsed.data.permissionCode),
        ),
      )
      .limit(1);

    if (parsed.data.grant && !existing) {
      await db.insert(rolePermissions).values({
        roleId: role.id,
        permissionCode: parsed.data.permissionCode,
      });
    } else if (!parsed.data.grant && existing) {
      await db.delete(rolePermissions).where(eq(rolePermissions.id, existing.id));
    }

    await recordAdminAudit(
      context,
      parsed.data.grant ? "developer.role.permission.grant" : "developer.role.permission.revoke",
      "role_permission",
      role.id,
      { permissionCode: parsed.data.permissionCode, roleCode: role.code },
    );

    return NextResponse.json({ ok: true, permissions: await permissionCodes(role.id) });
  } catch (error) {
    return authErrorResponse(error);
  }
}
