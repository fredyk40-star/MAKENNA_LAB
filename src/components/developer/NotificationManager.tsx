"use client";

import { useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { DeveloperCard } from "@/components/developer/DeveloperCard";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { NotificationAttachmentList } from "@/components/notifications/NotificationAttachmentList";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import {
  MAX_NOTIFICATION_ATTACHMENT_BYTES,
  MAX_NOTIFICATION_ATTACHMENTS,
  notificationAttachmentSchema,
  type NotificationAttachment,
} from "@/lib/notifications/attachments";
import { DEVELOPER_NOTIFICATION_SENDER } from "@/lib/notifications/brand";
import { resourceConfigs } from "@/lib/developer/ui-config";
import { CheckCheck, ChevronDown, ChevronUp, FilePlus2, Mail, Send, Trash2 } from "lucide-react";

type Audience = "all_active_parents" | "all_active_students" | "all_families";
type Message = { tone: "success" | "error"; text: string } | null;

const AUDIENCE_OPTIONS: Array<{ value: Audience; label: string }> = [
  { value: "all_active_parents", label: "All active parents" },
  { value: "all_active_students", label: "All active learners" },
  { value: "all_families", label: "Parents and learners" },
];

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function NotificationManager() {
  const { post, del, upload, ready, csrfError } = useAuthFetch();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [userId, setUserId] = useState("");
  const [audience, setAudience] = useState<Audience>("all_active_parents");
  const [attachments, setAttachments] = useState<NotificationAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [attachmentError, setAttachmentError] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [includeLearnerFamilies, setIncludeLearnerFamilies] = useState(true);
  const [ctaLabel, setCtaLabel] = useState("View notification");
  const [ctaUrl, setCtaUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [markAllFeedback, setMarkAllFeedback] = useState<Message>(null);
  const [readAllSignal, setReadAllSignal] = useState(0);
  const [message, setMessage] = useState<Message>(null);
  const [recordsOpen, setRecordsOpen] = useState(false);

  async function markAllRead() {
    if (markingAll) return;
    setMarkingAll(true);
    setMarkAllFeedback(null);
    try {
      const result = await post("/api/developer/notifications/mark-all-read", {});
      if (!result.ok) {
        setMarkAllFeedback({
          tone: "error",
          text: result.error?.message ?? "Could not mark notifications as read. Please try again.",
        });
        return;
      }
      setMarkAllFeedback({ tone: "success", text: "All notifications marked as read." });
      setReadAllSignal((value) => value + 1);
      window.dispatchEvent(new Event("makenna:developer-notifications-read"));
    } catch {
      setMarkAllFeedback({ tone: "error", text: "Could not mark notifications as read. Check your connection." });
    } finally {
      setMarkingAll(false);
    }
  }

  async function uploadFiles(files: FileList | File[]) {
    if (uploading) return;
    const selected = Array.from(files);
    const availableSlots = MAX_NOTIFICATION_ATTACHMENTS - attachments.length;
    if (selected.length > availableSlots) {
      setAttachmentError(`Add up to ${MAX_NOTIFICATION_ATTACHMENTS} attachments per announcement.`);
    } else {
      setAttachmentError("");
    }

    setUploading(true);
    try {
      for (const file of selected.slice(0, Math.max(availableSlots, 0))) {
        if (file.size > MAX_NOTIFICATION_ATTACHMENT_BYTES) {
          setAttachmentError(`${file.name} is over the 4 MB limit.`);
          continue;
        }
        const formData = new FormData();
        formData.append("file", file);
        const result = await upload("/api/developer/notifications/upload", formData);
        if (!result.ok) {
          setAttachmentError(result.error?.message ?? `Could not upload ${file.name}.`);
          continue;
        }
        const parsed = notificationAttachmentSchema.safeParse(result.attachment);
        if (!parsed.success) {
          setAttachmentError(`The upload for ${file.name} returned invalid file details.`);
          continue;
        }
        setAttachments((current) => [...current, parsed.data]);
      }
    } catch {
      setAttachmentError("Upload failed. Check your connection and try again.");
    } finally {
      setUploading(false);
    }
  }

  async function removeAttachment(attachment: NotificationAttachment) {
    setAttachmentError("");
    try {
      const result = await del("/api/developer/notifications/upload", { url: attachment.url });
      if (!result.ok) {
        setAttachmentError(result.error?.message ?? `Could not remove ${attachment.name}.`);
        return;
      }
      setAttachments((current) => current.filter((item) => item.url !== attachment.url));
    } catch {
      setAttachmentError(`Could not remove ${attachment.name}. Check your connection.`);
    }
  }

  async function broadcast(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || busy || uploading) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await post("/api/developer/notifications/broadcast", {
        title,
        body,
        attachments,
        sendEmail,
        includeLearnerFamilies,
        ctaLabel,
        ctaUrl,
        ...(userId ? { userId } : { audience }),
      });
      if (!result.ok) {
        setMessage({ tone: "error", text: result.error?.message ?? "Unable to broadcast notification." });
        return;
      }

      const delivery = (result.result ?? {}) as {
        parentCount?: number;
        childCount?: number;
        emailSent?: number;
        emailFailed?: number;
        emailSkipped?: number;
        emailRecipients?: number;
      };
      const recipients = [
        delivery.parentCount ? `${delivery.parentCount} family account${delivery.parentCount === 1 ? "" : "s"}` : "",
        delivery.childCount ? `${delivery.childCount} learner${delivery.childCount === 1 ? "" : "s"}` : "",
      ].filter(Boolean);
      const emailSummary = sendEmail
        ? delivery.emailRecipients
          ? ` Email: ${delivery.emailSent ?? 0}/${delivery.emailRecipients} delivered, ${delivery.emailFailed ?? 0} failed, ${delivery.emailSkipped ?? 0} preview/not configured.`
          : " No eligible parent email addresses were selected."
        : " Email delivery was turned off.";
      setMessage({
        tone: delivery.emailFailed ? "error" : "success",
        text: `In-app notification delivered to ${recipients.join(" and ") || "the selected account"}.${
          audience === "all_active_students" && includeLearnerFamilies && sendEmail
            ? " Their family contacts also received a copy."
            : ""
        }${emailSummary}`,
      });
      setTitle("");
      setBody("");
      setAttachments([]);
      setCtaLabel("View notification");
      setCtaUrl("");
    } catch {
      setMessage({ tone: "error", text: "Broadcast failed. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <DeveloperCard
        title="Broadcast a notification"
        description="Compose one announcement for the in-app inbox and email. Messages are signed by Makenna Lab."
      >
        {message && <Alert tone={message.tone}>{message.text}</Alert>}
        <DeveloperCsrfNotice csrfError={csrfError} />
        <form onSubmit={broadcast} className="grid gap-4 lg:grid-cols-2" suppressHydrationWarning>
          <label className="text-sm text-foreground/65">
            Subject
            <input
              required
              maxLength={150}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="A short, clear announcement title"
              className="mt-1 w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
            />
          </label>
          <label className="text-sm text-foreground/65">
            Audience
            <select
              value={audience}
              onChange={(event) => setAudience(event.target.value as Audience)}
              className="mt-1 w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
            >
              {AUDIENCE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-foreground/65 lg:col-span-2">
            Specific user ID (optional)
            <input
              value={userId}
              onChange={(event) => setUserId(event.target.value)}
              placeholder="Leave blank to use the audience above"
              className="mt-1 w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
            />
            <span className="mt-1 block text-xs text-foreground/45">
              A user ID targets one account and overrides the audience selection.
            </span>
          </label>
          <label className="text-sm text-foreground/65 lg:col-span-2">
            Message
            <textarea
              required
              rows={5}
              maxLength={20_000}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Write a helpful, concise announcement..."
              className="mt-1 w-full resize-y rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm leading-relaxed text-foreground outline-none focus:border-emerald-400/50"
            />
          </label>

          <div className="space-y-2 lg:col-span-2">
            <p className="text-sm font-medium text-foreground/75">Attachments</p>
            <label
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                void uploadFiles(event.dataTransfer.files);
              }}
              className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-foreground/20 bg-foreground/3 p-4 transition hover:border-emerald-400/50 hover:bg-emerald-400/5"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-700">
                <FilePlus2 className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">Drop files here or browse</span>
                <span className="mt-0.5 block text-xs text-foreground/50">
                  Up to 3 files, 4 MB each: images, MP4/WebM video, PDF, CSV, or text. Public links only - don't upload private data.
                </span>
              </span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,application/pdf,text/plain,text/csv"
                disabled={uploading || attachments.length >= MAX_NOTIFICATION_ATTACHMENTS}
                onChange={(event) => {
                  if (event.currentTarget.files) void uploadFiles(event.currentTarget.files);
                  event.currentTarget.value = "";
                }}
                className="sr-only"
              />
            </label>
            {uploading && <p role="status" className="text-xs text-emerald-700">Uploading attachment…</p>}
            {attachmentError && <p role="alert" className="text-xs text-rose-600">{attachmentError}</p>}
            {attachments.length > 0 && (
              <ul className="space-y-2">
                {attachments.map((attachment) => (
                  <li
                    key={attachment.url}
                    className="flex min-w-0 items-center gap-3 rounded-xl border border-foreground/10 bg-foreground/3 px-3 py-2"
                  >
                    <span className="min-w-0 flex-1 truncate text-sm text-foreground">{attachment.name}</span>
                    <span className="shrink-0 text-xs text-foreground/45">{formatSize(attachment.sizeBytes)}</span>
                    <button
                      type="button"
                      onClick={() => void removeAttachment(attachment)}
                      aria-label={`Remove ${attachment.name}`}
                      className="rounded-lg p-2 text-rose-600 transition hover:bg-rose-400/10"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
            <label className="text-sm text-foreground/65">
              Button label
              <input
                maxLength={40}
                value={ctaLabel}
                onChange={(event) => setCtaLabel(event.target.value)}
                className="mt-1 w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
              />
            </label>
            <label className="text-sm text-foreground/65">
              Button link
              <input
                maxLength={2048}
                value={ctaUrl}
                onChange={(event) => setCtaUrl(event.target.value)}
                placeholder="Leave blank for the matching inbox, or enter an HTTPS link"
                className="mt-1 w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
              />
            </label>
          </div>

          <div className="space-y-3 rounded-xl border border-foreground/10 bg-foreground/3 p-3 lg:col-span-2">
            <label className="flex items-start gap-3 text-sm text-foreground/75">
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(event) => setSendEmail(event.target.checked)}
                className="mt-0.5 size-4 accent-emerald-500"
              />
              <span>
                <span className="flex items-center gap-2 font-semibold"><Mail className="size-4" aria-hidden /> Send email copies</span>
                <span className="mt-1 block text-xs leading-relaxed text-foreground/50">
                  Email is sent privately to active parent account addresses. Learner-only broadcasts can include family contacts.
                </span>
              </span>
            </label>
            {audience === "all_active_students" && (
              <label className="flex items-start gap-3 border-t border-foreground/10 pt-3 text-sm text-foreground/75">
                <input
                  type="checkbox"
                  checked={includeLearnerFamilies}
                  onChange={(event) => setIncludeLearnerFamilies(event.target.checked)}
                  disabled={!sendEmail}
                  className="mt-0.5 size-4 accent-emerald-500"
                />
                <span className="text-xs leading-relaxed">
                  Also add a copy to the learner’s family inbox and email their parent/guardian.
                </span>
              </label>
            )}
          </div>

          <div className="grid gap-4 rounded-2xl border border-emerald-400/20 bg-slate-950/[0.03] p-4 lg:grid-cols-2 lg:col-span-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-foreground/45">Live preview</p>
              <p className="mt-2 text-xs font-bold tracking-wide text-emerald-700">{DEVELOPER_NOTIFICATION_SENDER}</p>
              <h3 className="mt-1 break-words text-base font-semibold text-foreground">
                {title || "Your announcement subject"}
              </h3>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/65">
                {body || "Your message will appear here in the family and learner inboxes."}
              </p>
              <NotificationAttachmentList attachments={attachments} />
              {ctaLabel.trim() && (
                <span className="mt-3 inline-flex min-h-9 items-center rounded-full bg-emerald-500 px-4 py-2 text-xs font-semibold text-white">
                  {ctaLabel} · {ctaUrl.trim() || (audience === "all_active_students" ? "Learner inbox" : "Family inbox")}
                </span>
              )}
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-foreground/10 bg-card/70 p-3 text-xs leading-relaxed text-foreground/55">
              <Mail className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden />
              <p>
                Email uses the same subject, message, attachment links, and action button. Videos and files are linked rather than embedded in email for compatibility.
              </p>
            </div>
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={!ready || busy || uploading || !title.trim() || !body.trim()}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-500/15 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="size-4" aria-hidden />
              {busy ? "Sending…" : "Send announcement"}
            </button>
          </div>
        </form>
      </DeveloperCard>

      <DeveloperCard
        title="Notification history"
        description="Review, filter, export, and manage notification records."
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => void markAllRead()}
              disabled={markingAll}
              className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-400/20 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCheck className="size-4" aria-hidden />
              {markingAll ? "Marking…" : "Mark all read"}
            </button>
            <button
              type="button"
              onClick={() => setRecordsOpen((open) => !open)}
              aria-expanded={recordsOpen}
              className="inline-flex items-center gap-2 rounded-full border border-foreground/15 px-3 py-2 text-xs font-semibold text-foreground/70 transition hover:bg-foreground/5"
            >
              {recordsOpen ? "Hide records" : "View records"}
              {recordsOpen ? <ChevronUp className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
            </button>
          </div>
        }
      >
        {markAllFeedback && <Alert tone={markAllFeedback.tone}>{markAllFeedback.text}</Alert>}
        {recordsOpen ? (
          <ResourceManager config={resourceConfigs.notifications} refreshSignal={readAllSignal} />
        ) : (
          <button
            type="button"
            onClick={() => setRecordsOpen(true)}
            className="flex w-full items-center justify-between gap-3 rounded-xl border border-dashed border-foreground/15 px-4 py-3 text-left transition hover:border-emerald-400/40 hover:bg-emerald-400/5"
          >
            <span>
              <span className="block text-sm font-medium text-foreground/75">Records are tucked away</span>
              <span className="mt-0.5 block text-xs text-foreground/45">Open the history to search and manage individual records.</span>
            </span>
            <ChevronDown className="size-4 shrink-0 text-foreground/50" aria-hidden />
          </button>
        )}
      </DeveloperCard>
    </div>
  );
}
