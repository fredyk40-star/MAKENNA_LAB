import { NextResponse } from "next/server";
import { z } from "zod";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { AuthError } from "@/lib/auth/errors";
import { requireDeveloperApi } from "@/lib/developer/context";
import { getCurrentUser } from "@/lib/auth/session";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import { developerFieldErrors } from "@/lib/validation/developer";
import { createResourceAsset } from "@/services/developer-admin";
import type { DeveloperContext } from "@/lib/developer/dto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

const assetSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().min(0).max(MAX_UPLOAD_BYTES),
  contentBase64: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    let context: DeveloperContext;
    try {
      context = await requireDeveloperApi(request, "developer.content.write");
    } catch (e) {
      const user = await getCurrentUser();
      const role = (user as { role?: string } | null)?.role;
      if (role === "teacher") {
        const t = await requireTeacherApiUser();
        // Teacher uploads are allowed for content authoring. Record audit as the acting user.
        context = {
          user: {
            id: t.id,
            email: t.email ?? "",
            fullName: t.fullName ?? null,
            status: t.status ?? "active",
            emailVerified: Boolean((t as { emailVerified?: boolean }).emailVerified),
            roles: ["teacher", "super_admin"],
            permissions: ["developer.content.read", "developer.content.write"],
          },
          ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined,
          userAgent: request.headers.get("user-agent") ?? undefined,
        };
      } else {
        throw e;
      }
    }

    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-resource-upload", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const formData = await request.formData();
    const fileValue = formData.get("file") ?? formData.get("asset");
    if (!(fileValue instanceof File)) {
      throw new AuthError("invalid_input", "Upload a file in the `file` field.");
    }
    if (fileValue.size > MAX_UPLOAD_BYTES) {
      throw new AuthError("invalid_input", "Files must be 2 MB or smaller.");
    }

    const fileNameValue = formData.get("fileName");
    const mimeValue = formData.get("mimeType");
    const parsed = assetSchema.safeParse({
      fileName: typeof fileNameValue === "string" && fileNameValue.trim() ? fileNameValue.trim() : fileValue.name,
      mimeType: typeof mimeValue === "string" && mimeValue.trim() ? mimeValue.trim() : (fileValue.type || "application/octet-stream"),
      sizeBytes: fileValue.size,
      contentBase64: Buffer.from(await fileValue.arrayBuffer()).toString("base64"),
    });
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

    const asset = await createResourceAsset(parsed.data, context);
    return NextResponse.json(
      { ok: true, asset, url: `/api/developer/resources/${asset.id}` },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof AuthError) return authErrorResponse(error);
    const message = error instanceof Error ? error.message : "Upload failed.";
    console.error("[developer/resources] upload failed", error);
    return apiError("internal_error", message || "Upload failed.", 500);
  }
}
