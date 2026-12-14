"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "@/components/auth/AuthFields";
import { AdaptiveSelect } from "@/components/developer/SearchableSelect";
import { CertificateCanvas } from "@/components/shared/CertificateCanvas";
import {
  CertificateMediaChips,
  CertificateMediaPreview,
  mediaIcon,
} from "@/components/shared/CertificateMedia";
import {
  describeCertificateAwardRule,
  parseCertificateAwardRule,
  withCertificateAwardRule,
  type CertificateAwardRule,
} from "@/lib/certificates/eligibility";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import {
  CERTIFICATE_MEDIA_LIMIT,
  CERTIFICATE_THEMES,
  DEFAULT_CERTIFICATE_DESIGN,
  guessMediaKind,
  isSafeCertificateUrl,
  parseCertificateDesign,
  themeFor,
  withCertificateDesign,
  type CertificateDesign,
  type CertificateMedia,
  type CertificateMediaKind,
} from "@/lib/certificates/design";
import { ImagePlus, Loader2, Printer, RotateCcw, Save, Trash2, Upload } from "lucide-react";

type TemplateRow = {
  id: string;
  code: string;
  title: string;
  description: string | null;
  criteria: unknown;
  isActive: boolean;
  displayOrder: number;
};

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

function inputClass() {
  return "w-full rounded-xl border border-surface-border bg-input px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-foreground/35 focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/15";
}

export function CertificateTemplateDesigner() {
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [design, setDesign] = useState<CertificateDesign>(DEFAULT_CERTIFICATE_DESIGN);
  const [awardRule, setAwardRule] = useState<CertificateAwardRule | null>(null);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [mediaKind, setMediaKind] = useState<CertificateMediaKind>("link");
  const [mediaTitle, setMediaTitle] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [preview, setPreview] = useState<CertificateMedia | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const mediaInput = useRef<HTMLInputElement>(null);
  const { patch, ready } = useAuthFetch();

  const selected = useMemo(
    () => templates.find((template) => template.id === selectedId) ?? null,
    [selectedId, templates],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/developer/certificateTemplates?pageSize=100", {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        items?: TemplateRow[];
        error?: { message?: string };
      };
      if (!response.ok || !data.items) {
        throw new Error(data.error?.message ?? "Unable to load certificate templates.");
      }
      setTemplates(data.items);
      const first = data.items[0];
      if (first) {
        setSelectedId((current) => current || first.id);
        setDesign(parseCertificateDesign(first.criteria));
        setAwardRule(parseCertificateAwardRule(first.criteria));
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load certificate templates.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  function selectTemplate(id: string) {
    const template = templates.find((item) => item.id === id);
    setSelectedId(id);
    setDesign(template ? parseCertificateDesign(template.criteria) : DEFAULT_CERTIFICATE_DESIGN);
    setAwardRule(template ? parseCertificateAwardRule(template.criteria) : null);
    setDirty(false);
    setMessage(null);
  }

  function update<K extends keyof CertificateDesign>(key: K, value: CertificateDesign[K]) {
    setDesign((current) => ({ ...current, [key]: value }));
    setDirty(true);
  }

  function updateAwardRule(next: CertificateAwardRule | null) {
    setAwardRule(next);
    setDirty(true);
  }

  function addMedia(item: CertificateMedia) {
    if (design.media.length >= CERTIFICATE_MEDIA_LIMIT) {
      setMessage({ tone: "error", text: `Attach up to ${CERTIFICATE_MEDIA_LIMIT} items.` });
      return;
    }
    update("media", [...design.media, item]);
  }

  async function uploadFile(file: File, mode: "logo" | "media") {
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type === "video/mp4";
    if (!isImage && !isVideo) {
      setMessage({ tone: "error", text: "Upload a PNG, JPEG, GIF, WebP, AVIF image or an MP4 clip." });
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setMessage({ tone: "error", text: "Uploads must be 2 MB or smaller. Host larger videos on a URL instead." });
      return;
    }
    setUploading(true);
    setMessage(null);
    try {
      const csrfResponse = await fetch("/api/auth/csrf", { cache: "no-store", credentials: "include" });
      const csrfData = (await csrfResponse.json().catch(() => ({}))) as { csrfToken?: string };
      if (!csrfData.csrfToken) {
        throw new Error("Could not initialise the security token. Refresh the page.");
      }
      const body = new FormData();
      body.append("file", file);
      body.append("fileName", file.name);
      body.append("mimeType", file.type || (isVideo ? "video/mp4" : "application/octet-stream"));
      const response = await fetch("/api/developer/resources", {
        method: "POST",
        credentials: "include",
        headers: { "X-CSRF-Token": csrfData.csrfToken },
        body,
      });
      const data = (await response.json().catch(() => ({}))) as { url?: string; error?: { message?: string } };
      if (!response.ok || !data.url) {
        throw new Error(data.error?.message ?? `Upload failed (${response.status}).`);
      }
      if (mode === "logo") {
        if (!isImage) throw new Error("The logo must be an image file.");
        update("logoUrl", data.url);
        setMessage({ tone: "success", text: "Logo attached. Save the template to publish it." });
      } else {
        addMedia({
          id: crypto.randomUUID(),
          kind: isVideo ? "video" : "image",
          title: file.name.replace(/\.[^.]+$/, "").slice(0, 120) || "Attachment",
          url: data.url,
        });
        setMessage({ tone: "success", text: "File attached. Save the template to publish it." });
      }
    } catch (uploadError) {
      setMessage({
        tone: "error",
        text: uploadError instanceof Error ? uploadError.message : "Upload failed.",
      });
    } finally {
      setUploading(false);
      if (logoInput.current) logoInput.current.value = "";
      if (mediaInput.current) mediaInput.current.value = "";
    }
  }

  function addMediaFromUrl() {
    const url = mediaUrl.trim();
    if (!isSafeCertificateUrl(url)) {
      setMessage({ tone: "error", text: "Enter an http(s) link or a platform asset URL." });
      return;
    }
    const kind = mediaKind === "link" ? guessMediaKind(url) : mediaKind;
    addMedia({
      id: crypto.randomUUID(),
      kind,
      title: mediaTitle.trim().slice(0, 120) || (kind === "link" ? "Resource" : kind === "video" ? "Video" : "Image"),
      url,
    });
    setMediaTitle("");
    setMediaUrl("");
    setMessage({ tone: "info", text: "Attachment added. Save the template to publish it." });
  }

  async function save() {
    if (!selected || !ready || saving) return;
    setSaving(true);
    setMessage(null);
    const criteria = JSON.stringify(
      withCertificateDesign(withCertificateAwardRule(selected.criteria, awardRule), design),
    );
    const result = await patch(`/api/developer/certificateTemplates/${encodeURIComponent(selected.id)}`, {
      code: selected.code,
      title: selected.title,
      description: (selected.description ?? "").slice(0, 500),
      criteria,
      isActive: Boolean(selected.isActive),
      displayOrder: Number(selected.displayOrder ?? 0),
    });
    setSaving(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to save the certificate design." });
      return;
    }
    setTemplates((current) =>
      current.map((template) => (template.id === selected.id ? { ...template, criteria } : template)),
    );
    setDirty(false);
    setMessage({ tone: "success", text: "Certificate design saved." });
  }

  const theme = themeFor(design.theme);

  if (loading) {
    return (
      <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-4 sm:p-6">
        <div className="flex items-center gap-2 text-sm text-foreground/55">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Loading certificate templates…
        </div>
      </div>
    );
  }

  if (error) return <Alert tone="error">{error}</Alert>;

  if (templates.length === 0) {
    return (
      <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-4 sm:p-6">
        <p className="text-sm text-foreground/70">
          Create a certificate template below to start designing it. The designer unlocks once the first
          template exists.
        </p>
      </div>
    );
  }

  return (
    <section className="space-y-5 rounded-2xl border border-foreground/10 bg-foreground/5 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Certificate designer</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Live preview, theme, seal, signature, attachments and the automatic award rule. Saves into the template criteria.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="certificate-template-select">Template</label>
          <AdaptiveSelect
            id="certificate-template-select"
            label="Template"
            value={selectedId}
            onChange={selectTemplate}
            options={templates.map((template) => ({ id: template.id, label: template.title }))}
            placeholder="Select a template…"
            className="w-full min-w-0 rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50 sm:w-auto"
          />
          <button
            type="button"
            onClick={() => {
              setDesign(DEFAULT_CERTIFICATE_DESIGN);
              setDirty(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 px-3 py-2.5 text-sm text-foreground/70 transition hover:text-foreground"
          >
            <RotateCcw className="size-4" aria-hidden /> Reset
          </button>
        </div>
      </div>

      {message && <Alert tone={message.tone}>{message.text}</Alert>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(340px,420px)]">
        <div className="min-w-0 space-y-3">
          <div className="rounded-2xl border border-foreground/10 bg-surface p-3 sm:p-4">
            <CertificateCanvas
              design={design}
              recipient="Ama Mensah"
              title={selected?.title ?? "Learning achievement"}
              code="ML-PREVIEW"
              issuedAt={new Date().toLocaleDateString(undefined, { dateStyle: "medium" })}
              sample
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CertificateMediaChips items={design.media} />
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-2 rounded-xl border border-foreground/15 px-3 py-1.5 text-xs text-foreground/70 transition hover:text-foreground"
            >
              <Printer className="size-3.5" aria-hidden /> Print / save as PDF
            </button>
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          <div>
            <span className="mb-1.5 block text-sm font-medium text-foreground/80">Theme</span>
            <div className="grid grid-cols-5 gap-2">
              {CERTIFICATE_THEMES.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => update("theme", option.key)}
                  aria-pressed={design.theme === option.key}
                  title={option.label}
                  className={`h-10 rounded-lg border-2 transition ${
                    design.theme === option.key
                      ? "border-emerald-300"
                      : "border-transparent opacity-80 hover:opacity-100"
                  }`}
                  style={{ background: option.background }}
                >
                  <span className="sr-only">{option.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-foreground/80">Accent</span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={design.accent || theme.accent}
                  onChange={(event) => update("accent", event.target.value)}
                  aria-label="Accent colour"
                  className="h-10 w-12 cursor-pointer rounded-lg border border-surface-border bg-input"
                />
                <button
                  type="button"
                  onClick={() => update("accent", "")}
                  className="text-xs text-foreground/55 underline-offset-2 hover:underline"
                >
                  Theme default
                </button>
              </div>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-foreground/80">Seal text</span>
              <input
                value={design.sealText}
                maxLength={24}
                onChange={(event) => update("sealText", event.target.value)}
                className={inputClass()}
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-foreground/80">Organisation</span>
            <input
              value={design.organisation}
              maxLength={80}
              onChange={(event) => update("organisation", event.target.value)}
              className={inputClass()}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-foreground/80">Award line</span>
            <textarea
              value={design.subtitle}
              maxLength={220}
              rows={3}
              onChange={(event) => update("subtitle", event.target.value)}
              className={inputClass()}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-foreground/80">Signatory</span>
              <input
                value={design.signatureName}
                maxLength={80}
                placeholder={design.organisation}
                onChange={(event) => update("signatureName", event.target.value)}
                className={inputClass()}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-foreground/80">Signatory role</span>
              <input
                value={design.signatureRole}
                maxLength={80}
                onChange={(event) => update("signatureRole", event.target.value)}
                className={inputClass()}
              />
            </label>
          </div>

          <div className="rounded-xl border border-foreground/10 bg-foreground/[0.03] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-foreground/80">Automatic award</span>
              {awardRule && <span className="text-xs text-foreground/40">{awardRule.event === "quiz" ? "Quiz" : awardRule.event === "lesson_count" ? "Lessons" : "Subject"}</span>}
            </div>
            <label className="mt-3 block">
              <span className="mb-1.5 block text-sm font-medium text-foreground/80">Award rule</span>
              <select
                value={awardRule?.event ?? "none"}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === "none") return updateAwardRule(null);
                  if (value === "quiz") return updateAwardRule({ event: "quiz", minScore: 90, requirePerfect: false });
                  if (value === "lesson_count") return updateAwardRule({ event: "lesson_count", minLessons: 5 });
                  return updateAwardRule({ event: "subject_completion" });
                }}
                className="w-full rounded-xl border border-surface-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/15"
              >
                <option value="none">Manual only (no automatic award)</option>
                <option value="quiz">Quiz score reaches a threshold</option>
                <option value="lesson_count">Learner completes N lessons</option>
                <option value="subject_completion">Learner completes all lessons in a subject</option>
              </select>
            </label>

            {awardRule?.event === "quiz" && (
              <label className="mt-3 block">
                <span className="mb-1.5 block text-sm font-medium text-foreground/80">Minimum score %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={awardRule.minScore}
                  onChange={(event) => {
                    const parsed = Number(event.target.value);
                    const minScore = Number.isFinite(parsed) ? Math.min(100, Math.max(0, Math.round(parsed))) : 0;
                    updateAwardRule({ event: "quiz", minScore, requirePerfect: minScore >= 100 });
                  }}
                  className="w-28 rounded-xl border border-surface-border bg-input px-2 py-1.5 text-center text-sm text-foreground outline-none [appearance:textfield] focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/15 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
              </label>
            )}

            {awardRule?.event === "lesson_count" && (
              <label className="mt-3 block">
                <span className="mb-1.5 block text-sm font-medium text-foreground/80">Lessons to complete</span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  step={1}
                  value={awardRule.minLessons}
                  onChange={(event) => {
                    const parsed = Number(event.target.value);
                    const minLessons = Number.isFinite(parsed) ? Math.min(500, Math.max(1, Math.round(parsed))) : 1;
                    updateAwardRule({ event: "lesson_count", minLessons });
                  }}
                  className="w-28 rounded-xl border border-surface-border bg-input px-2 py-1.5 text-center text-sm text-foreground outline-none [appearance:textfield] focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/15 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
              </label>
            )}

            <p className="mt-2 text-xs text-muted-foreground">{describeCertificateAwardRule(awardRule)}</p>
            {awardRule?.event === "quiz" && (
              <p className="mt-1 text-xs text-muted-foreground">
                When several templates match a quiz, the highest score threshold wins.
              </p>
            )}
            {awardRule?.event === "subject_completion" && (
              <p className="mt-1 text-xs text-muted-foreground">
                Awarded once per subject when the learner completes every published lesson in that subject.
              </p>
            )}
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-medium text-foreground/80">Logo</span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={logoInput}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp,image/avif"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadFile(file, "logo");
                }}
              />
              <button
                type="button"
                onClick={() => logoInput.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 px-3 py-2 text-sm text-foreground/75 transition hover:text-foreground disabled:opacity-50"
              >
                {uploading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
                {uploading ? "Uploading…" : "Upload image"}
              </button>
              {design.logoUrl && (
                <button
                  type="button"
                  onClick={() => update("logoUrl", "")}
                  className="inline-flex items-center gap-1.5 text-xs text-rose-600"
                >
                  <Trash2 className="size-3.5" aria-hidden /> Remove logo
                </button>
              )}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">Up to 2 MB. PNG, JPEG, GIF, WebP or AVIF.</p>
          </div>

          <div className="rounded-xl border border-foreground/10 bg-foreground/[0.03] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-foreground/80">Attachments</span>
              <span className="text-xs text-foreground/40">{design.media.length}/{CERTIFICATE_MEDIA_LIMIT}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Images, short MP4 clips or links. Learners open them in a modal from the certificate.
            </p>

            {design.media.length > 0 && (
              <ul className="mt-3 space-y-2">
                {design.media.map((item) => {
                  const Icon = mediaIcon[item.kind];
                  return (
                    <li
                      key={item.id}
                      className="flex items-center gap-2 rounded-lg border border-foreground/10 bg-card/60 px-2.5 py-2"
                    >
                      <Icon className="size-4 shrink-0 text-emerald-600" aria-hidden />
                      <button
                        type="button"
                        onClick={() => setPreview(item)}
                        className="min-w-0 flex-1 truncate text-left text-xs text-foreground/75 hover:text-foreground"
                      >
                        {item.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => update("media", design.media.filter((entry) => entry.id !== item.id))}
                        aria-label={`Remove ${item.title}`}
                        className="rounded-md p-1 text-foreground/45 transition hover:text-rose-600"
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-3 grid gap-2 sm:grid-cols-[90px_minmax(0,1fr)]">
              <select
                value={mediaKind}
                onChange={(event) => setMediaKind(event.target.value as CertificateMediaKind)}
                aria-label="Attachment type"
                className="rounded-lg border border-foreground/15 bg-input px-2 py-2 text-xs text-foreground outline-none"
              >
                <option value="link">Link</option>
                <option value="image">Image</option>
                <option value="video">Video</option>
              </select>
              <input
                value={mediaTitle}
                onChange={(event) => setMediaTitle(event.target.value)}
                placeholder="Label (optional)"
                className="rounded-lg border border-foreground/15 bg-input px-2.5 py-2 text-xs text-foreground outline-none placeholder:text-foreground/35"
              />
              <input
                value={mediaUrl}
                onChange={(event) => setMediaUrl(event.target.value)}
                placeholder="https://…"
                inputMode="url"
                className="sm:col-span-2 rounded-lg border border-foreground/15 bg-input px-2.5 py-2 text-xs text-foreground outline-none placeholder:text-foreground/35"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={addMediaFromUrl}
                className="inline-flex items-center gap-1.5 rounded-lg border border-foreground/15 px-2.5 py-1.5 text-xs text-foreground/75 transition hover:text-foreground"
              >
                <ImagePlus className="size-3.5" aria-hidden /> Add link
              </button>
              <input
                ref={mediaInput}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp,image/avif,video/mp4"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadFile(file, "media");
                }}
              />
              <button
                type="button"
                onClick={() => mediaInput.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-foreground/15 px-2.5 py-1.5 text-xs text-foreground/75 transition hover:text-foreground disabled:opacity-50"
              >
                <Upload className="size-3.5" aria-hidden /> Upload file
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-foreground/10 pt-3">
            <span className="mr-auto text-xs text-foreground/45">
              {dirty ? "Unsaved design changes" : "All changes saved"}
            </span>
            <button
              type="button"
              onClick={() => void save()}
              disabled={!ready || saving || !dirty}
              className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40"
            >
              <Save className="size-4" aria-hidden /> {saving ? "Saving…" : "Save design"}
            </button>
          </div>
        </div>
      </div>

      {preview && <CertificateMediaPreview item={preview} onClose={() => setPreview(null)} />}
    </section>
  );
}
