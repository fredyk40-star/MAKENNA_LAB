import { NextResponse } from "next/server";

import { put } from "@vercel/blob";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { AuthError } from "@/lib/auth/errors";
import { requireDeveloperApi } from "@/lib/developer/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-alphabet-upload", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const formData = await request.formData();
    const fileValue = formData.get("file");
    if (!(fileValue instanceof File)) {
      throw new AuthError("invalid_input", "Upload a file in the `file` field.");
    }
    if (fileValue.size === 0 || fileValue.size > MAX_UPLOAD_BYTES) {
      throw new AuthError("invalid_input", "Files must be between 1 byte and 5 MB.");
    }

    const folderRaw = formData.get("folder");
    const folder = typeof folderRaw === "string" && /^(images|audio)$/.test(folderRaw) ? folderRaw : "files";
    const mimeType = fileValue.type || "application/octet-stream";
    if (!mimeType.startsWith("image/") && !mimeType.startsWith("audio/")) {
      throw new AuthError("invalid_input", "Only image and audio files are allowed.");
    }

    const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
    if (!token) {
      throw new AuthError("invalid_input", "File storage is not configured (BLOB_READ_WRITE_TOKEN missing).");
    }

    const safeName = fileValue.name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-120) || "asset";
    const blob = await put(`makenna-lab/alphabet/${folder}/${Date.now()}-${safeName}`, fileValue, {
      access: "public",
      contentType: mimeType,
      token,
    });

    return NextResponse.json({ ok: true, url: blob.url }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
