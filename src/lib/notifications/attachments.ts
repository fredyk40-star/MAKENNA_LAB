import { z } from "zod";

export const MAX_NOTIFICATION_ATTACHMENTS = 3;
export const MAX_NOTIFICATION_ATTACHMENT_BYTES = 4 * 1024 * 1024;

export const notificationAttachmentTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "application/pdf",
  "text/plain",
  "text/csv",
] as const;

export const notificationAttachmentSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    url: z.string().url().max(2048),
    contentType: z.enum(notificationAttachmentTypes),
    sizeBytes: z.number().int().positive().max(MAX_NOTIFICATION_ATTACHMENT_BYTES),
  })
  .strict();

export const notificationAttachmentsSchema = z
  .array(notificationAttachmentSchema)
  .max(MAX_NOTIFICATION_ATTACHMENTS);

export type NotificationAttachment = z.infer<typeof notificationAttachmentSchema>;
