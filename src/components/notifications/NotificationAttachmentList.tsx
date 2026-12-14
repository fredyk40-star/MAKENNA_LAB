import Image from "next/image";
import { FileText, Image as ImageIcon, Paperclip, Video } from "lucide-react";

import type { NotificationAttachment } from "@/lib/notifications/attachments";

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function AttachmentIcon({ contentType }: { contentType: string }) {
  if (contentType.startsWith("image/")) return <ImageIcon className="size-4" aria-hidden />;
  if (contentType.startsWith("video/")) return <Video className="size-4" aria-hidden />;
  if (contentType === "application/pdf") return <FileText className="size-4" aria-hidden />;
  return <Paperclip className="size-4" aria-hidden />;
}

export function NotificationAttachmentList({
  attachments,
}: {
  attachments: NotificationAttachment[] | null | undefined;
}) {
  if (!attachments?.length) return null;

  return (
    <div className="mt-3 grid gap-2 sm:grid-cols-2">
      {attachments.map((attachment) => (
        <div
          key={attachment.url}
          className="min-w-0 overflow-hidden rounded-xl border border-foreground/10 bg-foreground/3"
        >
          {attachment.contentType.startsWith("image/") ? (
            <a href={attachment.url} target="_blank" rel="noreferrer" className="block">
              <Image
                src={attachment.url}
                alt={attachment.name}
                width={960}
                height={640}
                unoptimized
                className="max-h-72 w-full bg-black/5 object-contain"
              />
            </a>
          ) : attachment.contentType.startsWith("video/") ? (
            <video
              controls
              playsInline
              preload="metadata"
              className="max-h-72 w-full bg-black"
              aria-label={attachment.name}
            >
              <source src={attachment.url} type={attachment.contentType} />
              Your browser cannot play this video.{" "}
              <a href={attachment.url} target="_blank" rel="noreferrer">Open the video</a>
            </video>
          ) : null}
          <a
            href={attachment.url}
            target="_blank"
            rel="noreferrer"
            className="flex min-w-0 items-center gap-2 px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-foreground/5"
          >
            <AttachmentIcon contentType={attachment.contentType} />
            <span className="min-w-0 flex-1 truncate">{attachment.name}</span>
            <span className="shrink-0 text-foreground/40">{formatSize(attachment.sizeBytes)}</span>
          </a>
        </div>
      ))}
    </div>
  );
}
