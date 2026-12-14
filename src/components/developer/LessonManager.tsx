"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Eye, Languages, ListChecks, Pencil, Trash2, Wand2 } from "lucide-react";
import { loadOptions as loadDeveloperOptions, optionLabel } from "@/components/developer/ai-studio/api";
import type { OptionRecord } from "@/components/developer/ai-studio/types";
import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { LessonTranslationsEditor } from "@/components/developer/LessonTranslationsEditor";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { AdaptiveSelect } from "@/components/developer/SearchableSelect";
import { Modal } from "@/components/shared/Modal";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { resourceConfigs } from "@/lib/developer/ui-config";
import { type ContentAudience } from "@/lib/notifications/publish";
import { lines, nextSectionPosition } from "@/lib/developer/lesson-form";
import { Plus as PlusIcon } from "lucide-react";

type Lesson = {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  code?: string | null;
};
type Section = {
  id: string;
  lessonId: string;
  position: number;
  title: string;
  content: string | null;
  examples: string[];
  resources: Array<{ id: string; type: string; url: string; title: string | null }>;
  exercises: Array<{ id: string; position: number; prompt: string; expectedAnswer: string | null }>;
};
type ResourceRow = { type: "image" | "audio" | "video" | "pdf" | "text"; url: string; title: string };
type ExerciseRow = { prompt: string; expectedAnswer: string };
type Message = { tone: "success" | "error"; text: string } | null;
type ReadinessCheck = { key: string; label: string; passed: boolean; detail: string; required: boolean };
type Readiness = { ready: boolean; checks: ReadinessCheck[] };
type Pagination = { page: number; pageSize: number; total: number; totalPages: number };

const WORKFLOW = ["draft", "submit", "approve", "publish", "archive"] as const;
type WorkflowAction = (typeof WORKFLOW)[number];

const TRANSITIONS: Record<string, WorkflowAction[]> = {
  draft: ["submit", "archive"],
  in_review: ["approve", "draft"],
  approved: ["publish", "draft"],
  published: ["archive"],
  archived: ["draft"],
};

const RESOURCE_TYPES: ResourceRow["type"][] = ["image", "audio", "video", "pdf", "text"];
const RESOURCE_LABELS: Record<ResourceRow["type"], string> = {
  image: "Image",
  audio: "Audio",
  video: "Video",
  pdf: "PDF",
  text: "Text",
};

const inputClass =
  "w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-foreground/25 focus:border-emerald-400/50";
const labelClass = "block text-xs font-semibold uppercase tracking-widest text-foreground/45";

function resourceType(value: string): ResourceRow["type"] {
  return RESOURCE_TYPES.includes(value as ResourceRow["type"]) ? (value as ResourceRow["type"]) : "text";
}

function resourceTypeFromMime(mime: string): ResourceRow["type"] {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("video/")) return "video";
  if (mime === "application/pdf") return "pdf";
  return "text";
}

export function LessonManager({
  basePath = "/api/developer/lessons",
  resourceApi,
  subjectOptionsEndpoint = "/api/developer/subjects",
}: {
  basePath?: string;
  resourceApi?: string;
  subjectOptionsEndpoint?: string;
} = {}) {
  const { post, patch, del, csrfToken, ready, csrfError } = useAuthFetch();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState("");
  const [sections, setSections] = useState<Section[]>([]);
  const [sectionsLoading, setSectionsLoading] = useState(false);
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [readinessLoading, setReadinessLoading] = useState(false);
  const [canManageWorkflow, setCanManageWorkflow] = useState<boolean | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [subjectOptions, setSubjectOptions] = useState<OptionRecord[]>([]);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [generatingLessons, setGeneratingLessons] = useState(false);
  const [generateMessage, setGenerateMessage] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [position, setPosition] = useState("1");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [examples, setExamples] = useState("");
  const [resources, setResources] = useState<ResourceRow[]>([]);
  const [exercises, setExercises] = useState<ExerciseRow[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sectionBusy, setSectionBusy] = useState(false);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [showTranslations, setShowTranslations] = useState(false);
  const [confirmAction, setConfirmAction] = useState<WorkflowAction | null>(null);
  const [audience, setAudience] = useState<ContentAudience | null>(null);
  const [audienceLoading, setAudienceLoading] = useState(false);
  const [notifyFamilies, setNotifyFamilies] = useState(false);

  const selectedLesson = useMemo(
    () => lessons.find((lesson) => lesson.id === selected) ?? null,
    [lessons, selected],
  );
  const currentStatus = selectedLesson?.status ?? "";
  const allowedActions = TRANSITIONS[currentStatus] ?? [];

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadLessons = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: "25",
      search: debouncedSearch,
      filter: "",
    });
    try {
      const response = await fetch(`${basePath}?${params.toString()}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as {
        items?: Lesson[];
        pagination?: Pagination;
        error?: { message?: string };
      };
      if (!response.ok) throw new Error(data.error?.message ?? "Lessons could not be loaded.");
      setLessons(data.items ?? []);
      setPagination(data.pagination ?? null);
      setLoadError(null);
    } catch (caught) {
      setLessons([]);
      setPagination(null);
      setLoadError(caught instanceof Error ? caught.message : "Lessons could not be loaded.");
    }
  }, [debouncedSearch, page]);

  useEffect(() => {
    queueMicrotask(() => void loadLessons());
  }, [loadLessons, refreshKey]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      if (!selected) {
        setSections([]);
        setReadiness(null);
        setCanManageWorkflow(null);
        return;
      }

      setSectionsLoading(true);
      setReadinessLoading(true);

      void (async () => {
        try {
          const response = await fetch(`${basePath}/${encodeURIComponent(selected)}/sections`, {
            credentials: "include",
            cache: "no-store",
          });
          const data = (await response.json()) as {
            ok?: boolean;
            items?: Section[];
            error?: { message?: string };
          };
          if (!active) return;
          if (!response.ok || data.ok === false) {
            throw new Error(data.error?.message ?? "Sections could not be loaded.");
          }
          const items = data.items ?? [];
          setSections(items);
          setPosition(String(nextSectionPosition(items)));
        } catch (caught) {
          if (!active) return;
          setSections([]);
          setMessage({
            tone: "error",
            text: caught instanceof Error ? caught.message : "Sections could not be loaded.",
          });
        } finally {
          if (active) setSectionsLoading(false);
        }
      })();

      void (async () => {
        try {
          const response = await fetch(`${basePath}/${encodeURIComponent(selected)}/readiness`, {
            credentials: "include",
            cache: "no-store",
          });
          const data = (await response.json()) as {
            ok?: boolean;
            readiness?: Readiness;
            canManageWorkflow?: boolean;
          };
          if (!active) return;
          if (!response.ok || data.ok === false || !data.readiness) {
            setReadiness(null);
            setCanManageWorkflow(null);
            return;
          }
          setReadiness(data.readiness);
          setCanManageWorkflow(Boolean(data.canManageWorkflow));
        } catch {
          if (active) {
            setReadiness(null);
            setCanManageWorkflow(null);
          }
        } finally {
          if (active) setReadinessLoading(false);
        }
      })();
    });

    return () => {
      active = false;
    };
  }, [selected, refreshKey]);

  function resetSectionForm() {
    setEditingId(null);
    setPosition(String(nextSectionPosition(sections)));
    setTitle("");
    setContent("");
    setExamples("");
    setResources([]);
    setExercises([]);
  }

  function startEdit(section: Section) {
    setEditingId(section.id);
    setPosition(String(section.position));
    setTitle(section.title);
    setContent(section.content ?? "");
    setExamples(section.examples.join("\n"));
    setResources(section.resources.map((row) => ({
      type: resourceType(row.type),
      url: row.url,
      title: row.title ?? "",
    })));
    setExercises(section.exercises.map((row) => ({
      prompt: row.prompt,
      expectedAnswer: row.expectedAnswer ?? "",
    })));
    setMessage(null);
  }

  function updateResource(index: number, patchValue: Partial<ResourceRow>) {
    setResources((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, ...patchValue } : row));
  }

  function updateExercise(index: number, patchValue: Partial<ExerciseRow>) {
    setExercises((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, ...patchValue } : row));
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
      setResources((rows) => [...rows, {
        type: resourceTypeFromMime(file.type),
        url: data.url!,
        title: file.name,
      }]);
      setMessage({ tone: "success", text: `Uploaded ${file.name}. Save the section to attach it.` });
    } catch (caught) {
      setMessage({ tone: "error", text: caught instanceof Error ? caught.message : "Unable to upload file." });
    } finally {
      setUploading(false);
    }
  }

  async function saveSection(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || !ready || sectionBusy) return;
    const numericPosition = Number(position);
    if (!Number.isInteger(numericPosition) || numericPosition < 1 || numericPosition > 500) {
      setMessage({ tone: "error", text: "Section position must be a whole number from 1 to 500." });
      return;
    }
    if (!title.trim()) {
      setMessage({ tone: "error", text: "Enter a section title." });
      return;
    }

    setSectionBusy(true);
    setMessage(null);
    const payload = {
      position: numericPosition,
      title: title.trim(),
      content,
      examples: lines(examples),
      resources: resources
        .filter((row) => row.url.trim())
        .map((row) => ({ type: row.type, url: row.url.trim(), title: row.title.trim() || undefined })),
      exercises: exercises
        .filter((row) => row.prompt.trim())
        .map((row) => ({ prompt: row.prompt.trim(), expectedAnswer: row.expectedAnswer.trim() || undefined })),
    };
    const result = editingId
      ? await patch(`${basePath}/${encodeURIComponent(selected)}/sections/${encodeURIComponent(editingId)}`, payload)
      : await post(`${basePath}/${encodeURIComponent(selected)}/sections`, payload);
    setSectionBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "The section could not be saved." });
      return;
    }
    setMessage({ tone: "success", text: editingId ? "Section updated." : "Section added." });
    setEditingId(null);
    setTitle("");
    setContent("");
    setExamples("");
    setResources([]);
    setExercises([]);
    setRefreshKey((value) => value + 1);
  }

  async function removeSection(section: Section) {
    if (!selected || !ready || busy) return;
    if (!window.confirm(`Delete section "${section.title}"? This cannot be undone.`)) return;
    setBusy(true);
    setMessage(null);
    const result = await del(
      `${basePath}/${encodeURIComponent(selected)}/sections/${encodeURIComponent(section.id)}`,
    );
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to delete section." });
      return;
    }
    if (editingId === section.id) resetSectionForm();
    setMessage({ tone: "success", text: "Section deleted and positions renumbered." });
    setRefreshKey((value) => value + 1);
  }

  async function moveSection(section: Section, direction: "up" | "down") {
    if (!selected || !ready || busy) return;
    setBusy(true);
    setMessage(null);
    const result = await post(
      `${basePath}/${encodeURIComponent(selected)}/sections/reorder`,
      { sectionId: section.id, direction },
    );
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "The section could not be moved." });
      return;
    }
    const items = Array.isArray(result.items) ? result.items as Section[] : null;
    if (items) {
      setSections(items);
      if (!editingId) setPosition(String(nextSectionPosition(items)));
    } else {
      setRefreshKey((value) => value + 1);
    }
    setMessage({ tone: "success", text: `Section moved ${direction}.` });
  }

  async function duplicateLesson() {
    if (!selected || !ready || busy) return;
    if (!window.confirm("Duplicate this lesson as a new unpublished draft? Sections, resources, exercises, objectives and mappings are copied.")) {
      return;
    }
    setBusy(true);
    setMessage(null);
    const result = await post(`${basePath}/${encodeURIComponent(selected)}/duplicate`, {});
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "The lesson could not be duplicated." });
      return;
    }
    const lesson = result.lesson as { id?: string; code?: string; title?: string } | undefined;
    if (lesson?.id) {
      const duplicate: Lesson = {
        id: lesson.id,
        title: lesson.title ?? "Lesson copy",
        status: "draft",
        code: lesson.code ?? null,
        description: selectedLesson?.description ?? null,
      };
      setLessons((rows) => rows.some((row) => row.id === duplicate.id) ? rows : [duplicate, ...rows]);
      setSelected(duplicate.id);
      setEditingId(null);
      setTitle("");
      setContent("");
      setExamples("");
      setResources([]);
      setExercises([]);
      setMessage({
        tone: "success",
        text: `Created ${lesson.code ?? "a copy"} as a new draft. Review its readiness before submitting.`,
      });
    } else {
      setMessage({ tone: "success", text: "Lesson duplicated as a new draft." });
      setRefreshKey((value) => value + 1);
    }
  }

  async function openConfirm(action: WorkflowAction) {
    setConfirmAction(action);
    setMessage(null);
    if (action !== "publish") return;

    setAudience(null);
    setAudienceLoading(true);
    setNotifyFamilies(false);
    try {
      const response = await fetch(`${basePath}/${encodeURIComponent(selected)}/audience`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as { ok?: boolean; audience?: ContentAudience | null };
      if (data.ok) {
        const resolved = data.audience ?? null;
        setAudience(resolved);
        setNotifyFamilies(resolved?.scope === "classes");
      }
    } catch {
      // The publish must never be blocked by audience lookups.
    } finally {
      setAudienceLoading(false);
    }
  }

  async function runWorkflow(action: WorkflowAction) {
    if (!selected || !ready || busy) return;
    setBusy(true);
    setMessage(null);
    setConfirmAction(null);
    const result = await patch(`${basePath}/${encodeURIComponent(selected)}/workflow`, {
      action,
      ...(action === "publish" ? { notifyFamilies } : {}),
    });
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to update lesson status." });
      return;
    }
    const notification = (result.lesson as { notification?: { familiesNotified?: number } } | undefined)?.notification;
    setMessage({
      tone: "success",
      text: `Lesson moved to ${action.replaceAll("_", " ")}.${
        action === "publish" && notification?.familiesNotified
          ? ` ${notification.familiesNotified} famil${notification.familiesNotified === 1 ? "y" : "ies"} notified.`
          : ""
      }`,
    });
    setRefreshKey((value) => value + 1);
  }

  const loadSubjectOptions = useCallback(async () => {
    try {
      setSubjectOptions(await loadDeveloperOptions(subjectOptionsEndpoint));
    } catch {
      setGenerateMessage("The subject taxonomy could not be loaded. Refresh and try again.");
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadSubjectOptions());
  }, [loadSubjectOptions]);

  function toggleSubject(subjectId: string) {
    setSelectedSubjectIds((rows) => {
      if (rows.includes(subjectId)) return rows.filter((row) => row !== subjectId);
      if (rows.length >= 20) {
        setGenerateMessage("Select at most 20 subjects for a bulk generation run.");
        return rows;
      }
      return [...rows, subjectId];
    });
  }

  async function generateAiLessons(all = false) {
    if (!all && selectedSubjectIds.length === 0) {
      setGenerateMessage("Select at least one subject or choose generate for all.");
      return;
    }
    if (generatingLessons) return;

    setGeneratingLessons(true);
    setGenerateMessage(null);
    const response = await post(`${basePath}/generate/bulk`, all ? { all: true } : { subjectIds: selectedSubjectIds });
    setGeneratingLessons(false);
    if (!response.ok) {
      setGenerateMessage(response.error?.message ?? "Bulk AI lesson generation failed.");
      return;
    }
    const results = (response.results ?? []) as Array<{ subjectId: string; jobId: string; status: string }>;
    const completed = results.filter((result) => result.status === "completed");
    const failed = results.filter((result) => result.status !== "completed");
    setGenerateMessage(
      `Started AI lesson generation for ${results.length} subject${results.length === 1 ? "" : "s"} (${completed.length} completed, ${failed.length} failed). Generated drafts then go through review before publish.`,
    );
  }

  function actionDisabledReason(action: WorkflowAction): string | null {
    if (canManageWorkflow === false) return "Only verified super administrators can change lesson state.";
    if (!currentStatus) return "Select a lesson first.";
    if (!allowedActions.includes(action)) {
      return `A ${currentStatus.replaceAll("_", " ")} lesson cannot move to ${action}. Follow the review workflow.`;
    }
    if ((action === "submit" || action === "publish") && readiness && !readiness.ready) {
      return "Complete the required readiness checks first.";
    }
    return null;
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <ResourceManager config={{ ...resourceConfigs.lessons, api: resourceApi ?? basePath, fields: resourceConfigs.lessons.fields.map((f) => f.name === "subjectId" ? { ...f, optionsEndpoint: subjectOptionsEndpoint } : f) }} />

      <section className="rounded-3xl border border-indigo-400/20 bg-indigo-400/5 p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl border border-indigo-400/25 bg-indigo-400/10 text-indigo-200">
            <Wand2 className="size-4" aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-semibold text-foreground">AI bulk lesson generation</h2>
            <p className="text-sm text-foreground/55">
              Generate one AI lesson draft per selected subject across the curriculum taxonomy.
            </p>
          </div>
        </div>
        {generateMessage && (
          <div className="mt-4">
            <Alert tone={generateMessage.startsWith("Started") ? "success" : "error"}>{generateMessage}</Alert>
          </div>
        )}
        <div className="mt-4 max-h-72 overflow-y-auto rounded-2xl border border-foreground/10 bg-foreground/[0.02] p-3">
          {subjectOptions.length === 0 ? (
            <p className="text-sm text-foreground/50">Subject list unavailable. Refresh to load the taxonomy subjects.</p>
          ) : (
            <div className="space-y-1">
              {subjectOptions.map((subject) => {
                const checked = selectedSubjectIds.includes(subject.id);
                return (
                  <label key={subject.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-foreground/70 hover:bg-foreground/5">
                    <input
                      type="checkbox"
                      className="size-4 accent-indigo-400"
                      checked={checked}
                      onChange={() => toggleSubject(subject.id)}
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-foreground/85">{optionLabel(subject)}</span>
                      {subject.description ? (
                        <span className="block truncate text-[11px] text-foreground/40">{subject.description}</span>
                      ) : null}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={generatingLessons}
            onClick={() => void generateAiLessons(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-indigo-500 to-violet-600 px-4 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40"
          >
            <Wand2 className="size-4" aria-hidden /> Generate for all subjects
          </button>
          <button
            type="button"
            disabled={selectedSubjectIds.length === 0 || generatingLessons}
            onClick={() => void generateAiLessons(false)}
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-400/30 bg-indigo-400/10 px-4 py-2.5 text-sm font-semibold text-indigo-100 disabled:opacity-40"
          >
            <Wand2 className="size-4" aria-hidden /> Generate for selected subjects
          </button>
          <span className="text-xs text-foreground/45">
            {selectedSubjectIds.length}/20 subjects selected.
          </span>
        </div>
      </section>

      <section className="rounded-3xl border border-emerald-400/20 bg-emerald-400/5 p-5 backdrop-blur-xl">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-600">
            <ListChecks className="size-4" aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-semibold text-foreground">Review workflow, readiness and lesson sections</h2>
            <p className="text-sm text-foreground/55">
              Workflow transitions, section changes, duplicates and translations are audited.
            </p>
          </div>
        </div>

        {message && <div className="mt-4"><Alert tone={message.tone}>{message.text}</Alert></div>}
        <DeveloperCsrfNotice csrfError={csrfError} />

        <div className="mt-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(12rem,18rem)] lg:items-end">
          <label className="block min-w-0 space-y-1">
            <span className={labelClass}>Lesson</span>
            <AdaptiveSelect
              id="lesson-select"
              label="Lesson"
              value={selected}
              onChange={(value) => {
                setSelected(value);
                setAudience(null);
                setNotifyFamilies(false);
                setPreviewOpen(false);
                setShowTranslations(false);
                setEditingId(null);
                setTitle("");
                setContent("");
                setExamples("");
                setResources([]);
                setExercises([]);
                setMessage(null);
              }}
              options={lessons.map((lesson) => ({ id: lesson.id, label: `${lesson.title} (${lesson.status})` }))}
              placeholder="Select a lesson…"
              className="w-full min-w-0 rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground"
            />
          </label>
          <div className="flex min-w-0 flex-wrap gap-2">
            <button
              type="button"
              disabled={!selected || busy}
              onClick={() => setPreviewOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-foreground/15 bg-foreground/5 px-3 py-2 text-xs font-medium text-foreground/70 disabled:opacity-40"
            >
              <Eye className="size-3.5" aria-hidden /> Preview
            </button>
            <button
              type="button"
              disabled={!selected || !ready || busy}
              onClick={() => void duplicateLesson()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-foreground/15 bg-foreground/5 px-3 py-2 text-xs font-medium text-foreground/70 disabled:opacity-40"
            >
              <Copy className="size-3.5" aria-hidden /> Duplicate
            </button>
            <button
              type="button"
              disabled={!selected}
              onClick={() => setShowTranslations((value) => !value)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-foreground/15 bg-foreground/5 px-3 py-2 text-xs font-medium text-foreground/70 disabled:opacity-40"
            >
              <Languages className="size-3.5" aria-hidden /> Translations
            </button>
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <label className="flex min-w-0 items-center gap-2">
            <span className="sr-only">Search lessons</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search lessons by title or code…"
              className={inputClass}
            />
          </label>
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-foreground/50">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className="rounded-lg border border-foreground/15 px-2.5 py-1.5 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="min-w-0">
              {pagination ? `Page ${pagination.page} of ${Math.max(1, pagination.totalPages)} · ${pagination.total} lessons` : "—"}
            </span>
            <button
              type="button"
              disabled={!pagination || page >= pagination.totalPages}
              onClick={() => setPage((value) => value + 1)}
              className="rounded-lg border border-foreground/15 px-2.5 py-1.5 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
        {loadError && <p className="mt-2 text-sm text-rose-600">{loadError}</p>}

        {selected && (
          <div className="mt-4 flex flex-wrap gap-2">
            {WORKFLOW.map((action) => {
              const reason = actionDisabledReason(action);
              return (
                <button
                  key={action}
                  type="button"
                  disabled={Boolean(reason) || busy}
                  title={reason ?? undefined}
                  onClick={() => {
                    if (action === "publish" || action === "archive") void openConfirm(action);
                    else void runWorkflow(action);
                  }}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize transition disabled:cursor-not-allowed disabled:opacity-35 ${
                    action === "publish"
                      ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-600"
                      : action === "archive"
                        ? "border-amber-400/30 bg-amber-400/5 text-amber-600"
                        : "border-foreground/15 bg-foreground/5 text-foreground/70"
                  }`}
                >
                  {action.replaceAll("_", " ")}
                </button>
              );
            })}
          </div>
        )}
        {canManageWorkflow === false && selected && (
          <p className="mt-2 text-xs text-foreground/45">
            Workflow transitions are limited to verified super administrators. You can still manage sections and
            translations.
          </p>
        )}

        {selected && (
          <div className="mt-5 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground/85">Publish readiness</h3>
              {readinessLoading ? (
                <span className="text-xs text-foreground/45">Checking…</span>
              ) : readiness ? (
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                  readiness.ready
                    ? "border border-emerald-400/30 bg-emerald-400/10 text-emerald-600"
                    : "border border-amber-400/30 bg-amber-400/10 text-amber-600"
                }`}>
                  {readiness.ready ? "Ready to submit" : "Needs attention"}
                </span>
              ) : (
                <span className="text-xs text-foreground/45">Checklist unavailable</span>
              )}
            </div>
            {readiness && (
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {readiness.checks.map((check) => (
                  <li key={check.key} className="flex items-start gap-2 rounded-xl border border-foreground/8 bg-card/50 p-2.5">
                    <span
                      aria-hidden
                      className={`mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        check.passed
                          ? "bg-emerald-400/15 text-emerald-600"
                          : check.required
                            ? "bg-rose-400/15 text-rose-600"
                            : "bg-amber-400/15 text-amber-600"
                      }`}
                    >
                      {check.passed ? "✓" : check.required ? "!" : "•"}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-medium text-foreground/75">{check.label}</span>
                      <span className="block text-[11px] leading-4 text-foreground/45">{check.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {showTranslations && selected && (
        <LessonTranslationsEditor
          lessonId={selected}
          sections={sections.map((section) => ({ id: section.id, position: section.position, title: section.title }))}
          sourceTitle={selectedLesson?.title ?? "Lesson"}
          sourceDescription={selectedLesson?.description ?? null}
        />
      )}

      {selected && (
        <section className="rounded-3xl border border-foreground/10 bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">Sections</h2>
              <p className="text-sm text-foreground/55">
                Add, edit, reorder or delete sections. Deleting a section renumbers the rest.
              </p>
            </div>
            {sectionsLoading && <span className="text-xs text-foreground/45">Loading sections…</span>}
          </div>

          {sections.length === 0 && !sectionsLoading ? (
            <div className="mt-4">
              <DeveloperEmptyState title="No sections yet" description="Add the first section for this lesson." />
            </div>
          ) : (
            <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
              <div className="space-y-2">
                {sections.map((section, index) => (
                  <div key={section.id} className="rounded-xl border border-foreground/10 bg-card p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground/85">{section.position}. {section.title}</p>
                        {section.content && <p className="mt-1 line-clamp-2 text-xs text-foreground/45">{section.content}</p>}
                        <p className="mt-1 text-[11px] text-foreground/35">
                          {section.resources.length} resource{section.resources.length === 1 ? "" : "s"} ·{" "}
                          {section.exercises.length} exercise{section.exercises.length === 1 ? "" : "s"}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          aria-label={`Move ${section.title} up`}
                          disabled={index === 0 || busy}
                          onClick={() => void moveSection(section, "up")}
                          className="rounded-lg border border-foreground/15 p-2 text-foreground/50 transition hover:border-emerald-400/40 hover:text-emerald-600 disabled:opacity-30"
                        >
                          <ArrowUp className="size-3.5" aria-hidden />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${section.title} down`}
                          disabled={index === sections.length - 1 || busy}
                          onClick={() => void moveSection(section, "down")}
                          className="rounded-lg border border-foreground/15 p-2 text-foreground/50 transition hover:border-emerald-400/40 hover:text-emerald-600 disabled:opacity-30"
                        >
                          <ArrowDown className="size-3.5" aria-hidden />
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit section ${section.title}`}
                          onClick={() => startEdit(section)}
                          className="rounded-lg border border-foreground/15 p-2 text-foreground/50 transition hover:border-sky-400/40 hover:text-sky-600"
                        >
                          <Pencil className="size-3.5" aria-hidden />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete section ${section.title}`}
                          disabled={!ready || busy}
                          onClick={() => void removeSection(section)}
                          className="rounded-lg border border-foreground/15 p-2 text-foreground/50 transition hover:border-rose-400/40 hover:text-rose-600 disabled:opacity-40"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={saveSection} className="space-y-3 self-start rounded-2xl border border-foreground/10 bg-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground/80">{editingId ? "Edit section" : "Add section"}</h3>
                  {editingId && (
                    <button type="button" onClick={resetSectionForm} className="text-xs text-foreground/50 underline">
                      Cancel
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2">
                  <label className="block text-xs text-foreground/50">
                    Position
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={position}
                      onChange={(event) => setPosition(event.target.value)}
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                  <label className="block text-xs text-foreground/50">
                    Title
                    <input
                      required
                      maxLength={200}
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                </div>
                <label className="block text-xs text-foreground/50">
                  Content
                  <textarea
                    rows={4}
                    value={content}
                    onChange={(event) => setContent(event.target.value)}
                    className={`${inputClass} mt-1`}
                  />
                </label>
                <label className="block text-xs text-foreground/50">
                  Examples (one per line)
                  <textarea
                    rows={2}
                    value={examples}
                    onChange={(event) => setExamples(event.target.value)}
                    className={`${inputClass} mt-1`}
                  />
                </label>

                <div className="space-y-2 rounded-xl border border-foreground/10 bg-card/50 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-foreground/60">Resources</span>
                    <button type="button" onClick={() => setResources((rows) => [...rows, { type: "text", url: "", title: "" }])} className="text-xs text-emerald-600">
                      + Add
                    </button>
                  </div>
                  {resources.map((resource, index) => (
                    <div key={index} className="space-y-1.5 rounded-lg border border-foreground/10 p-2">
                      <div className="flex flex-wrap gap-1.5">
                        <select
                          aria-label="Resource type"
                          value={resource.type}
                          onChange={(event) => updateResource(index, { type: resourceType(event.target.value) })}
                          className="w-24 min-w-0 rounded-lg border border-foreground/15 bg-card px-2 py-1.5 text-xs text-foreground sm:w-20"
                        >
                          {RESOURCE_TYPES.map((type) => <option key={type} value={type}>{RESOURCE_LABELS[type]}</option>)}
                        </select>
                        <input
                          aria-label="Resource URL"
                          value={resource.url}
                          onChange={(event) => updateResource(index, { url: event.target.value })}
                          placeholder="https://… or /path"
                          className="min-w-0 flex-1 basis-40 rounded-lg border border-foreground/15 bg-card px-2 py-1.5 text-xs text-foreground"
                        />
                        <button
                          type="button"
                          aria-label="Remove resource"
                          onClick={() => setResources((rows) => rows.filter((_, rowIndex) => rowIndex !== index))}
                          className="shrink-0 rounded-lg border border-foreground/15 px-2 py-1.5 text-foreground/50 hover:text-rose-600"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </button>
                      </div>
                      <input
                        aria-label="Resource title"
                        value={resource.title}
                        onChange={(event) => updateResource(index, { title: event.target.value })}
                        placeholder="Resource title (optional)"
                        className="w-full rounded-lg border border-foreground/15 bg-card px-2 py-1.5 text-xs text-foreground"
                      />
                    </div>
                  ))}
                  <label className="block text-[11px] text-foreground/45">
                    Upload a file (2 MB max)
                    <input
                      type="file"
                      accept="image/*,audio/*,application/pdf,text/*,video/mp4"
                      disabled={!ready || uploading}
                      onChange={(event) => void uploadAsset(event.target.files?.[0])}
                      className="mt-1 w-full text-[11px] text-foreground/70 file:mr-2 file:rounded-lg file:border-0 file:bg-foreground/10 file:px-2 file:py-1 file:text-foreground/80"
                    />
                  </label>
                </div>

                <div className="space-y-2 rounded-xl border border-foreground/10 bg-card/50 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-foreground/60">Exercises</span>
                    <button type="button" onClick={() => setExercises((rows) => [...rows, { prompt: "", expectedAnswer: "" }])} className="text-xs text-emerald-600">
                      + Add
                    </button>
                  </div>
                  {exercises.map((exercise, index) => (
                    <div key={index} className="space-y-1.5 rounded-lg border border-foreground/10 p-2">
                      <div className="flex gap-1.5">
                        <input
                          aria-label="Exercise prompt"
                          value={exercise.prompt}
                          onChange={(event) => updateExercise(index, { prompt: event.target.value })}
                          placeholder="Practice question"
                          className="min-w-0 flex-1 rounded-lg border border-foreground/15 bg-card px-2 py-1.5 text-xs text-foreground"
                        />
                        <button
                          type="button"
                          aria-label="Remove exercise"
                          onClick={() => setExercises((rows) => rows.filter((_, rowIndex) => rowIndex !== index))}
                          className="rounded-lg border border-foreground/15 px-2 text-foreground/50 hover:text-rose-600"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </button>
                      </div>
                      <input
                        aria-label="Expected answer"
                        value={exercise.expectedAnswer}
                        onChange={(event) => updateExercise(index, { expectedAnswer: event.target.value })}
                        placeholder="Expected answer (optional)"
                        className="w-full rounded-lg border border-foreground/15 bg-card px-2 py-1.5 text-xs text-foreground"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={!ready || sectionBusy || uploading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40"
                >
                  <PlusIcon className="size-4" aria-hidden /> {sectionBusy ? "Saving…" : editingId ? "Save section" : "Add section"}
                </button>
              </form>
            </div>
          )}
        </section>
      )}

      {previewOpen && selected && (
        <Modal onClose={() => setPreviewOpen(false)}>
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-sky-400/20 bg-card p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-sky-600">Learner preview</p>
                <h2 className="mt-1 text-xl font-semibold text-foreground">{selectedLesson?.title}</h2>
                {selectedLesson?.description && <p className="mt-1 text-sm text-foreground/55">{selectedLesson.description}</p>}
              </div>
              <button type="button" onClick={() => setPreviewOpen(false)} className="rounded-lg border border-foreground/15 px-3 py-2 text-xs text-foreground/60">
                Close
              </button>
            </div>
            <div className="mt-5 space-y-5">
              {sections.length === 0 && <p className="text-sm text-foreground/50">This lesson has no sections yet.</p>}
              {sections.map((section) => (
                <article key={section.id} className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4">
                  <h3 className="text-sm font-semibold text-foreground/85">{section.position}. {section.title}</h3>
                  {section.content && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground/65">{section.content}</p>}
                  {section.examples.length > 0 && (
                    <div className="mt-3">
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-foreground/40">Examples</p>
                      <ul className="mt-1 list-inside list-disc space-y-1 text-sm text-foreground/60">
                        {section.examples.map((example, index) => <li key={index}>{example}</li>)}
                      </ul>
                    </div>
                  )}
                  {section.resources.length > 0 && (
                    <div className="mt-3">
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-foreground/40">Resources</p>
                      <ul className="mt-1 space-y-1 text-sm">
                        {section.resources.map((resource) => (
                          <li key={resource.id}>
                            <a href={resource.url} target="_blank" rel="noreferrer" className="text-sky-600 underline">
                              {resource.title || resource.url}
                            </a>
                            <span className="ml-2 text-[11px] uppercase text-foreground/35">{resource.type}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {section.exercises.length > 0 && (
                    <div className="mt-3 space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-foreground/40">Practice</p>
                      {section.exercises.map((exercise) => (
                        <div key={exercise.id} className="rounded-xl border border-foreground/10 bg-card/60 p-2.5">
                          <p className="text-sm text-foreground/70">{exercise.prompt}</p>
                          {exercise.expectedAnswer && (
                            <p className="mt-1 text-xs text-emerald-600/70">Expected: {exercise.expectedAnswer}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>
        </Modal>
      )}

      {confirmAction && (
        <Modal onClose={() => setConfirmAction(null)}>
          <div className="w-full max-w-md rounded-3xl border border-amber-400/25 bg-card p-4 sm:p-6">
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
                  <p className="text-xs text-foreground/50">
                    Audience could not be loaded. You can still publish; family notifications stay off unless you tick
                    the box.
                  </p>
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
                disabled={busy}
                onClick={() => void runWorkflow(confirmAction)}
                className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40"
              >
                {busy ? "Working…" : "Confirm"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
