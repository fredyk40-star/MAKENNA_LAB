import { describe, expect, it } from "vitest";

import {
  MAX_NOTIFICATION_ATTACHMENT_BYTES,
  MAX_NOTIFICATION_ATTACHMENTS,
  notificationAttachmentSchema,
  notificationAttachmentsSchema,
} from "../src/lib/notifications/attachments";

const attachment = {
  name: "launch.webp",
  url: "https://sample.public.blob.vercel-storage.com/makenna-lab/notification-broadcasts/dev-id/launch.webp",
  contentType: "image/webp",
  sizeBytes: 240_000,
};

describe("notification attachments", () => {
  it("accepts supported, bounded attachment metadata", () => {
    expect(notificationAttachmentSchema.safeParse(attachment).success).toBe(true);
    expect(
      notificationAttachmentSchema.safeParse({
        ...attachment,
        sizeBytes: MAX_NOTIFICATION_ATTACHMENT_BYTES,
      }).success,
    ).toBe(true);
  });

  it("rejects unsupported types, oversized files, and too many attachments", () => {
    expect(notificationAttachmentSchema.safeParse({ ...attachment, contentType: "text/html" }).success).toBe(false);
    expect(
      notificationAttachmentSchema.safeParse({
        ...attachment,
        sizeBytes: MAX_NOTIFICATION_ATTACHMENT_BYTES + 1,
      }).success,
    ).toBe(false);
    expect(
      notificationAttachmentsSchema.safeParse(
        Array.from({ length: MAX_NOTIFICATION_ATTACHMENTS + 1 }, (_, index) => ({
          ...attachment,
          name: `${index}-${attachment.name}`,
        })),
      ).success,
    ).toBe(false);
  });
});
