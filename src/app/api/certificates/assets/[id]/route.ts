import { authErrorResponse } from "@/lib/auth/api";
import { readPublicCertificateAsset } from "@/services/certificate-assets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** Public read access to certificate artwork referenced by an active template. */
export async function GET(_request: Request, { params }: Context) {
  try {
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      return new Response("Not found", { status: 404 });
    }
    const asset = await readPublicCertificateAsset(id);
    if (!asset) {
      return new Response("Not found", { status: 404 });
    }
    return new Response(asset.bytes, {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Length": String(asset.bytes.byteLength),
        "Content-Security-Policy": "sandbox",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
