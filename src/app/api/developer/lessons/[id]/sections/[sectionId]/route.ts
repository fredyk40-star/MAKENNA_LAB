import { NextResponse } from "next/server";
import { z } from "zod";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { developerFieldErrors } from "@/lib/validation/developer";
import { deleteLessonSection, updateLessonSection } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string; sectionId: string }> };

const paramsSchema = z.object({
  id: z.string().min(1).max(80),
  sectionId: z.string().min(1).max(80),
});

const resourceSchema = z.object({
  type: z.enum(["image", "audio", "video", "pdf", "text"]),
  url: z.string().trim().min(1).max(2000),
  title: z.string().trim().max(200).optional(),
});

const sectionSchema = z.object({
  position: z.number().int().min(0).max(1000),
  title: z.string().trim().min(1).max(200),
  content: z.string().max(20_000).optional(),
  examples: z.array(z.string().trim().min(1).max(2000)).max(20).optional(),
  exercises: z
    .array(
      z.object({
        prompt: z.string().trim().min(1).max(2000),
        expectedAnswer: z.string().trim().max(2000).optional(),
      }),
    )
    .max(20)
    .optional(),
  resourceUrls: z.array(z.string().trim().max(300)).max(20).optional(),
  resources: z.array(resourceSchema).max(20).optional(),
});

export async function PATCH(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-lesson-section", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsedParams = paramsSchema.safeParse(await params);
    if (!parsedParams.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "validation_error",
            message: "Check the highlighted fields.",
            fields: developerFieldErrors(parsedParams.error),
          },
        },
        { status: 400 },
      );
    }
    const parsed = sectionSchema.safeParse(await readDeveloperJson(request));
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

    const section = await updateLessonSection(parsedParams.data.sectionId, parsed.data, context);
    return NextResponse.json({ ok: true, section });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-lesson-section", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsedParams = paramsSchema.safeParse(await params);
    if (!parsedParams.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "validation_error",
            message: "Check the highlighted fields.",
            fields: developerFieldErrors(parsedParams.error),
          },
        },
        { status: 400 },
      );
    }
    const result = await deleteLessonSection(parsedParams.data.sectionId, context);
    return NextResponse.json(result);
  } catch (error) {
    return authErrorResponse(error);
  }
}
