import { del, put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { z } from "zod";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { AuthError } from "@/lib/auth/errors";
import { requireDeveloperApi } from "@/lib/developer/context";
import {
  MAX_NOTIFICATION_ATTACHMENT_BYTES,
  notificationAttachmentTypes,
} from "@/lib/notifications/attachments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const typeSet = new Set<string>(notificationAttachmentTypes);
const deleteSchema = z.object({ url: z.string().url().max(2048) });

function safeFileName(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-100) || "attachment";
}

function hasExpectedSignature(bytes: Uint8Array, contentType: string): boolean {
  const startsWith = (...signature: number[]) =>
    signature.every((byte, index) => bytes[index] === byte);
  if (contentType === "image/jpeg") return startsWith(0xff, 0xd8, 0xff);
  if (contentType === "image/png") return startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  if (contentType === "image/gif") return startsWith(0x47, 0x49, 0x46, 0x38);
  if (contentType === "image/webp") {
    return startsWith(0x52, 0x49, 0x46, 0x46) &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  }
  if (contentType === "video/mp4") {
    return bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70;
  }
  if (contentType === "video/webm") return startsWith(0x1a, 0x45, 0xdf, 0xa3);
  if (contentType === "application/pdf") return startsWith(0x25, 0x50, 0x44, 0x46, 0x2d);
  return contentType === "text/plain" || contentType === "text/csv"
    ? !bytes.subarray(0, Math.min(bytes.length, 1024)).includes(0)
    : false;
}

function isOwnedNotificationBlob(value: string, developerId: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname.endsWith(".public.blob.vercel-storage.com") &&
      url.pathname.startsWith(`/makenna-lab/notification-broadcasts/${developerId}/`)
    );
  } catch {
    return false;
  }
}

function storageToken(): string {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) {
    throw new AuthError("invalid_input", "File storage is not configured for notification attachments.");
  }
  return token;
}

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.notifications.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-notification-upload", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AuthError("invalid_input", "Choose a file to attach.");
    }
    if (file.size === 0 || file.size > MAX_NOTIFICATION_ATTACHMENT_BYTES) {
      throw new AuthError("invalid_input", "Each attachment must be between 1 byte and 4 MB.");
    }
    if (!typeSet.has(file.type)) {
      throw new AuthError("invalid_input", "Use an image, MP4/WebM video, PDF, CSV, or plain-text file.");
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!hasExpectedSignature(bytes, file.type)) {
      throw new AuthError("invalid_input", "The file content does not match its selected file type.");
    }

    const token = storageToken();
    const name = file.name.trim().slice(0, 120) || "attachment";
    const path = `makenna-lab/notification-broadcasts/${context.user.id}/${crypto.randomUUID()}-${safeFileName(name)}`;
    const blob = await put(path, file, {
      access: "public",
      contentType: file.type,
      token,
    });

    return NextResponse.json(
      {
        ok: true,
        attachment: { name, url: blob.url, contentType: file.type, sizeBytes: file.size },
      },
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.notifications.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-notification-upload-delete", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = deleteSchema.safeParse(await request.json());
    if (!parsed.success || !isOwnedNotificationBlob(parsed.data?.url ?? "", context.user.id)) {
      throw new AuthError("invalid_input", "This attachment cannot be removed.");
    }
    await del(parsed.data.url, { token: storageToken() });

    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return authErrorResponse(error);
  }
}
