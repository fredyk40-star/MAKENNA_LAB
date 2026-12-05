"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { AdaptiveSelect } from "@/components/developer/SearchableSelect";
import { Modal } from "@/components/shared/Modal";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { resourceConfigs } from "@/lib/developer/ui-config";
import { type ContentAudience } from "@/lib/notifications/publish";
import { ListChecks, Plus, Trash2 } from "lucide-react";

type Lesson = { id: string; title: string; status: string };
type Section = { id: string; position: number; title: string; content?: string | null };
type Message = { tone: "success" | "error"; text: string } | null;

const WORKFLOW = ["draft", "submit", "approve", "publish", "archive"] as const;

export function LessonManager() {
  const { post, patch, del, csrfToken, ready, csrfError } = useAuthFetch();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selected, setSelected] = useState("");
  const [sections, setSections] = useState<Section[]>([]);
  const [position, setPosition] = useState("1");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [assetUrl, setAssetUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [confirmAction, setConfirmAction] = useState<(typeof WORKFLOW)[number] | null>(null);
  const [audience, setAudience] = useState<ContentAudience | null>(null);
  const [audienceLoading, setAudienceLoading] = useState(false);
  const [notifyFamilies, setNotifyFamilies] = useState(false);

  const loadLessons = useCallback(async () => {
    const response = await fetch("/api/developer/lessons?pageSize=100", {
      credentials: "include",
      cache: "no-store",
    });
    const data = (await response.json()) as { items?: Lesson[] };
    setLessons(data.items ?? []);
  }, []);

  const loadSections = useCallback(async (lessonId: string) => {
    const response = await fetch(`/api/developer/lessons/${encodeURIComponent(lessonId)}/sections`, {
      credentials: "include",
      cache: "no-store",
    });
    const data = (await response.json()) as { ok?: boolean; items?: Section[] };
    setSections(response.ok && data.ok !== false ? data.items ?? [] : []);
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadLessons().catch(() => undefined));
  }, [loadLessons]);

  useEffect(() => {
    queueMicrotask(() => {
      if (selected) void loadSections(selected).catch(() => undefined);
      else setSections([]);
    });
  }, [selected, loadSections]);

  async function runWorkflow(action: (typeof WORKFLOW)[number]) {
    if (!selected || !ready || busy) return;
    setBusy(true);
    setMessage(null);
    setConfirmAction(null);
    if (action === "publish" && selected) {
      setAudience(null);
      setAudienceLoading(true);
      let resolved: ContentAudience | null = null;
      try {
        const response = await fetch(`/api/developer/lessons/${encodeURIComponent(selected)}/audience`, {
          credentials: "include",
          cache: "no-store",
        });
        const data = (await response.json()) as { ok?: boolean; audience?: ContentAudience | null };
        if (data.ok) {
          resolved = data.audience ?? null;
          setAudience(resolved);
        }
      } catch {
        // The publish must never be blocked by audience lookups.
      } finally {
        setAudienceLoading(false);
      }
      setNotifyFamilies(resolved?.scope === "classes");
    }
    const result = await patch(`/api/developer/lessons/${encodeURIComponent(selected)}/workflow`, {
      action,
      ...(action === "publish" ? { notifyFamilies } : {}),
    });
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to update lesson status." });
      return;
    }
    setMessage({ tone: "success", text: `Lesson moved to ${action.replaceAll("_", " ")}.` });
    await loadLessons();
    await loadSections(selected);
  }

  async function uploadAsset(file: File | undefined) {
    if (!file || !csrfToken || uploading) return;
    if (file.size > 2 * 1024 * 1024) {
      setMessage({ tone: "error", text: "Files must be 2 MB or smaller." });
      return;
    }
    setUploading(true);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.set("file", file);
      const response = await fetch("/api/developer/resources", {
        method: "POST",
        credentials: "include",
        headers: { "X-CSRF-Token": csrfToken },
        body: formData,
      });
      const data = (await response.json()) as {
        ok?: boolean; url?: string; error?: { message?: string };
      };
      if (!response.ok || data.ok === false || !data.url) {
        throw new Error(data.error?.message ?? "Unable to upload file.");
      }
      setAssetUrl(data.url);
      setMessage({ tone: "success", text: `Uploaded ${file.name}. Attach it by saving the section.` });
    } catch (caught) {
      setMessage({ tone: "error", text: caught instanceof Error ? caught.message : "Unable to upload file." });
    } finally {
      setUploading(false);
    }
  }

  async function addSection(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || !ready || busy) return;
    setBusy(true);
    setMessage(null);
    const result = await post(`/api/developer/lessons/${encodeURIComponent(selected)}/sections`, {
      position: Number(position),
      title,
      content,
      resourceUrls: assetUrl ? [assetUrl] : [],
    });
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to add section." });
      return;
    }
    setTitle("");
    setContent("");
    setAssetUrl("");
    setMessage({ tone: "success", text: "Section saved." });
    await loadSections(selected);
  }

  async function removeSection(section: Section) {
    if (!selected || !ready || busy) return;
    setBusy(true);
    setMessage(null);
    const result = await del(
      `/api/developer/lessons/${encodeURIComponent(selected)}/sections/${encodeURIComponent(section.id)}`,
    );
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to delete section." });
      return;
    }
    setMessage({ tone: "success", text: "Section deleted." });
    await loadSections(selected);
  }

  return (
    <div className="space-y-6">
      <ResourceManager config={resourceConfigs.lessons} />

      <section className="rounded-3xl border border-emerald-400/20 bg-emerald-400/5 p-5 backdrop-blur-xl">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-200">
            <ListChecks className="size-4" aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-semibold text-foreground">Review workflow and lesson sections</h2>
            <p className="text-sm text-foreground/55">Workflow transitions and section changes are audited.</p>
          </div>
        </div>

        {message && <div className="mt-4"><Alert tone={message.tone}>{message.text}</Alert></div>}
        <DeveloperCsrfNotice csrfError={csrfError} />

        <div className="mt-5 flex min-w-0 flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <label htmlFor="lesson-select" className="text-sm text-foreground/60">Lesson</label>
          <AdaptiveSelect
            id="lesson-select"
            label="Lesson"
            value={selected}
            onChange={(value) => {
              setSelected(value);
              setAudience(null);
              setNotifyFamilies(false);
            }}
            options={lessons.map((lesson) => ({ id: lesson.id, label: `${lesson.title} (${lesson.status})` }))}
            placeholder="Select a lesson…"
            className="w-full min-w-0 rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground sm:max-w-md"
          />
          <div className="flex flex-wrap gap-2">
            {WORKFLOW.map((action) => (
              <button
                key={action}
                type="button"
                disabled={!selected || !ready || busy}
                onClick={() => {
                  if (action === "publish" || action === "archive") setConfirmAction(action);
                  else void runWorkflow(action);
                }}
                className="rounded-lg border border-foreground/15 bg-foreground/5 px-3 py-2 text-xs font-medium capitalize text-foreground/70 transition hover:border-emerald-400/40 hover:text-emerald-200 disabled:opacity-40"
              >
                {action.replaceAll("_", " ")}
              </button>
            ))}
          </div>
        </div>

        {selected && (
          <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div>
              <h3 className="mb-3 text-sm font-semibold text-foreground/80">Sections</h3>
              {sections.length === 0 ? (
                <DeveloperEmptyState title="No sections yet" description="Add the first section for this lesson." />
              ) : (
                <div className="space-y-2">
                  {sections.map((section) => (
                    <div key={section.id} className="flex items-start justify-between gap-3 rounded-xl border border-foreground/10 bg-white/[0.03] p-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground/85">{section.position}. {section.title}</p>
                        {section.content && <p className="mt-1 line-clamp-2 text-xs text-foreground/45">{section.content}</p>}
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete section ${section.title}`}
                        disabled={!ready || busy}
                        onClick={() => void removeSection(section)}
                        className="rounded-lg border border-foreground/15 p-2 text-foreground/50 transition hover:border-rose-400/40 hover:text-rose-200 disabled:opacity-40"
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <form onSubmit={addSection} className="space-y-3 rounded-2xl border border-foreground/10 bg-white/[0.03] p-4">
              <h3 className="text-sm font-semibold text-foreground/80">Add section</h3>
              <label className="block text-xs text-foreground/50">
                Position
                <input
                  type="number"
                  min={1}
                  value={position}
                  onChange={(event) => setPosition(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-foreground/15 bg-card px-3 py-2 text-sm text-foreground"
                />
              </label>
              <label className="block text-xs text-foreground/50">
                Title
                <input
                  required
                  maxLength={200}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-foreground/15 bg-card px-3 py-2 text-sm text-foreground"
                />
              </label>
              <label className="block text-xs text-foreground/50">
                Content
                <textarea
                  rows={4}
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-foreground/15 bg-card px-3 py-2 text-sm text-foreground"
                />
              </label>
              <label className="block text-xs text-foreground/50">
                Optional resource (2 MB max)
                <input
                  type="file"
                  accept="image/*,application/pdf,text/*,video/mp4"
                  disabled={!ready || uploading}
                  onChange={(event) => void uploadAsset(event.target.files?.[0])}
                  className="mt-1 w-full text-xs text-foreground/70 file:mr-2 file:rounded-lg file:border-0 file:bg-foreground/10 file:px-2 file:py-1 file:text-foreground/80"
                />
              </label>
              {assetUrl && <p className="break-all text-xs text-emerald-200">Attached: {assetUrl}</p>}
              <button
                type="submit"
                disabled={!ready || busy || uploading}
                className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40"
              >
                <Plus className="size-4" aria-hidden /> Add section
              </button>
            </form>
          </div>
        )}
      </section>

      {confirmAction && (
        <Modal onClose={() => setConfirmAction(null)}>
          <div className="w-full max-w-md rounded-3xl border border-amber-400/25 bg-card p-6">
            <h2 className="text-lg font-semibold text-foreground">Confirm {confirmAction}?</h2>
            <p className="mt-2 text-sm text-foreground/60">
              This changes the lesson state in the database and is recorded in the audit log.
            </p>
            {confirmAction === "publish" && (
              <div className="mt-4 rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
                {audienceLoading ? (
                  <p className="text-xs text-foreground/50">Checking audience…</p>
                ) : audience ? (
                  audience.scope === "classes" ? (
                    <p className="text-xs text-foreground/60">
                      <span className="font-medium text-foreground/85">Notify {audience.familyCount} families</span> in {audience.classNames.join(", ")} ({audience.childCount} children).
                    </p>
                  ) : (
                    <p className="text-xs text-foreground/60">
                      <span className="font-medium text-foreground/85">Notify all active families</span> ({audience.familyCount} parents).
                    </p>
                  )
                ) : (
                  <p className="text-xs text-foreground/50">Audience could not be loaded.</p>
                )}
                <label className="mt-3 flex items-start gap-2 text-xs text-foreground/60">
                  <input
                    type="checkbox"
                    checked={notifyFamilies}
                    onChange={(event) => setNotifyFamilies(event.target.checked)}
                    className="mt-0.5 size-4 accent-emerald-400"
                    disabled={audienceLoading}
                  />
                  <span>
                    Notify families about this publish. Uncheck to skip notifications; publishing still succeeds.
                  </span>
                </label>
              </div>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setConfirmAction(null)} className="rounded-xl border border-foreground/15 px-4 py-2.5 text-sm text-foreground/70">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void runWorkflow(confirmAction)}
                className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-foreground"
              >
                Confirm
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
