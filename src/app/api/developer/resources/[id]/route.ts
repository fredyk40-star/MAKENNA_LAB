import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema } from "@/lib/validation/developer";
import { deleteResourceAsset, readResourceAssetBytes } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.read");
    const guarded = await rateLimitGuard(request, "developer-resource-read", 300, 60 * 1000, context.user.id);
    if (guarded) return guarded;

    const parsed = idParamSchema.safeParse(await params);
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const asset = await readResourceAssetBytes(parsed.data.id);
    return new Response(asset.bytes, {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Length": String(asset.bytes.byteLength),
        "Content-Security-Policy": "sandbox",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[developer/resources] asset read failed", error);
    return authErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-resource-delete", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = idParamSchema.safeParse(await params);
    if (!parsed.success) return developerValidationResponse(parsed.error);
    await deleteResourceAsset(parsed.data.id, context);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
