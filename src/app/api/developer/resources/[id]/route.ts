import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema } from "@/lib/validation/developer";
import { deleteResourceAsset, getResourceAsset } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

const SAFE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/csv",
  "video/mp4",
]);

export async function GET(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request);
    const guarded = rateLimitGuard(request, "developer-resource-read", 300, 60 * 1000, context.user.id);
    if (guarded) return guarded;

    const parsed = idParamSchema.safeParse(await params);
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const asset = await getResourceAsset(parsed.data.id);
    if (!SAFE_MIMES.has(asset.mimeType)) {
      return NextResponse.json(
        { ok: false, error: { code: "invalid_input", message: "Unsupported file type." } },
        { status: 400 },
      );
    }

    let bytes: ArrayBuffer;
    if (asset.blobUrl) {
      const stored = await fetch(asset.blobUrl, { cache: "no-store" });
      if (!stored.ok) {
        return NextResponse.json(
          { ok: false, error: { code: "storage_error", message: "Stored file is unavailable." } },
          { status: 502 },
        );
      }
      bytes = await stored.arrayBuffer();
    } else {
      const decoded = Buffer.from(asset.contentBase64, "base64");
      bytes = decoded.buffer.slice(
        decoded.byteOffset,
        decoded.byteOffset + decoded.byteLength,
      ) as ArrayBuffer;
    }
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Length": String(bytes.byteLength),
        "Content-Security-Policy": "sandbox",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request);
    const guarded =
      csrfGuard(request) ??
      rateLimitGuard(request, "developer-resource-delete", 60, 60 * 60 * 1000, context.user.id);
    if (guarded) return guarded;

    const parsed = idParamSchema.safeParse(await params);
    if (!parsed.success) return developerValidationResponse(parsed.error);
    await deleteResourceAsset(parsed.data.id, context);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
