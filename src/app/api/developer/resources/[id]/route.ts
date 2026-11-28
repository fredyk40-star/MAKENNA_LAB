import { NextResponse } from "next/server";

import { authErrorResponse, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema } from "@/lib/validation/developer";
import { getResourceAsset } from "@/services/developer-admin";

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

    const bytes = Uint8Array.from(Buffer.from(asset.contentBase64, "base64"));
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
