"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, FileClock, Pencil, Plus, RefreshCw, X } from "lucide-react";

import { Alert, Field, inputClass } from "@/components/auth/AuthFields";
import { DeveloperCard, DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { AdaptiveSelect } from "@/components/developer/SearchableSelect";
import { controlClass, formatDate, getJson, messageFrom } from "./api";
import type { AiPromptVersion, ApiError, AuthFetch, StudioConfig } from "./types";

type Mode = "create" | "edit";
type PromptForm = {
  name: string;
  generatorKey: string;
  category: string;
  systemPrompt: string;
  userPromptTemplate: string;
  description: string;
  activate: boolean;
};

const emptyForm: PromptForm = {
  name: "",
  generatorKey: "",
  category: "general",
  systemPrompt: "",
  userPromptTemplate: "",
  description: "",
  activate: true,
};

export function PromptVersionManager({
  auth,
  config,
  refreshToken,
  onChanged,
}: {
  auth: AuthFetch;
  config: StudioConfig | null;
  refreshToken: number;
  onChanged: () => void;
}) {
  const [prompts, setPrompts] = useState<AiPromptVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [generatorFilter, setGeneratorFilter] = useState("");
  const [mode, setMode] = useState<Mode | null>(null);
  const [editing, setEditing] = useState<AiPromptVersion | null>(null);
  const [form, setForm] = useState<PromptForm>(emptyForm);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = generatorFilter ? `?generatorKey=${encodeURIComponent(generatorFilter)}` : "";
      const data = await getJson<{ ok?: boolean; prompts?: AiPromptVersion[]; error?: ApiError }>(
        `/api/developer/ai/prompts${query}`,
      );
      setPrompts(data.prompts ?? []);
      setLoadError("");
    } catch (error) {
      setLoadError(messageFrom(error, "Unable to load prompt versions."));
    } finally {
      setLoading(false);
    }
  }, [generatorFilter]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load, refreshToken]);

  const generatorKeys = useMemo(() => {
    const keys = new Set<string>();
    prompts.forEach((prompt) => {
      if (prompt.generatorKey) keys.add(prompt.generatorKey);
    });
    config?.prompts.forEach((prompt) => {
      if (prompt.generatorKey) keys.add(prompt.generatorKey);
    });
    return [...keys].sort();
  }, [config, prompts]);

  function openCreate() {
    setMode("create");
    setEditing(null);
    setForm({ ...emptyForm, generatorKey: generatorFilter });
    setMessage(null);
  }

  function openEdit(prompt: AiPromptVersion) {
    setMode("edit");
    setEditing(prompt);
    setForm({
      name: prompt.name,
      generatorKey: prompt.generatorKey ?? generatorFilter,
      category: prompt.category,
      systemPrompt: prompt.systemPrompt ?? "",
      userPromptTemplate: prompt.userPromptTemplate ?? "",
      description: prompt.description ?? "",
      activate: prompt.isActive,
    });
    setMessage(null);
  }

  function closeForm() {
    setMode(null);
    setEditing(null);
    setForm(emptyForm);
  }

  function change<K extends keyof PromptForm>(key: K, value: PromptForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!mode || !auth.ready || busy) return;
    if (form.name.trim().length < 2 || form.systemPrompt.trim().length < 10 || form.userPromptTemplate.trim().length < 10) {
      setMessage({ tone: "error", text: "Name needs at least 2 characters; both prompt fields need at least 10." });
      return;
    }
    if (mode === "create" && form.generatorKey.trim().length < 2) {
      setMessage({ tone: "error", text: "Enter a generator key (at least 2 characters)." });
      return;
    }
    setBusy(true);
    setMessage(null);
    const body: Record<string, unknown> = {
      name: form.name.trim(),
      systemPrompt: form.systemPrompt,
      userPromptTemplate: form.userPromptTemplate,
      description: form.description.trim() || undefined,
      activate: form.activate,
    };
    if (mode === "create") {
      body.generatorKey = form.generatorKey.trim();
      body.category = form.category.trim() || "general";
    }
    const result =
      mode === "create"
        ? await auth.post("/api/developer/ai/prompts", body)
        : await auth.patch(`/api/developer/ai/prompts/${encodeURIComponent(editing!.id)}`, body);
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: messageFrom(result, "Unable to save the prompt version.") });
      return;
    }
    setMessage({ tone: "success", text: mode === "create" ? "Prompt version created." : "Prompt version updated." });
    closeForm();
    void load();
    onChanged();
  }

  async function activate(prompt: AiPromptVersion) {
    if (!auth.ready || busy || prompt.isActive) return;
    setBusy(true);
    setMessage(null);
    const result = await auth.post(`/api/developer/ai/prompts/${encodeURIComponent(prompt.id)}/activate`, {});
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: messageFrom(result, "Unable to activate this prompt version.") });
      return;
    }
    setMessage({ tone: "success", text: `${prompt.name} v${prompt.version} is now active.` });
    void load();
    onChanged();
  }

  return (
    <DeveloperCard
      title="Prompt versions"
      description="Create, edit and activate versioned prompts. Version text is never stored with credentials."
      icon={FileClock}
      action={
        <button
          type="button"
          onClick={openCreate}
          disabled={!auth.ready || busy}
          className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-3 py-2 text-xs font-semibold text-foreground transition disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="size-3.5" aria-hidden /> New version
        </button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 p-3">
        <label className="flex w-full min-w-0 flex-1 basis-full items-center gap-2 text-xs text-foreground/50 sm:w-auto sm:min-w-[220px] sm:basis-auto">
          <span className="shrink-0">Generator</span>
          <AdaptiveSelect
            id="prompt-generator-filter"
            label="Filter prompt versions by generator"
            value={generatorFilter}
            onChange={setGeneratorFilter}
            options={generatorKeys.map((key) => ({ id: key, label: key.replaceAll("_", " ") }))}
            placeholder="All generators"
            className={`${controlClass} py-2`}
          />
        </label>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2 text-xs text-foreground/70 transition hover:text-foreground"
        >
          <RefreshCw className="size-3.5" aria-hidden /> Refresh
        </button>
      </div>

      {loadError && (
        <div className="mb-4">
          <Alert tone="error">{loadError}</Alert>
        </div>
      )}
      {message && (
        <div className="mb-4">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}

      <div className="w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-foreground/10 bg-white/[0.03]">
        {loading ? (
          <div className="space-y-3 p-4">
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-11 animate-pulse rounded-lg bg-foreground/5" />
            ))}
          </div>
        ) : prompts.length === 0 ? (
          <div className="p-4">
            <DeveloperEmptyState title="No prompt versions found" description="Create a version for a generator to enable AI content creation." />
          </div>
        ) : (
          <div className="w-full min-w-0 max-w-full overflow-x-auto">
            <table className="responsive-table w-full min-w-[660px] text-left text-sm">
              <thead className="border-b border-foreground/10 bg-white/[0.04] text-xs uppercase tracking-wide text-foreground/45">
                <tr>
                  <th className="px-4 py-3 font-medium">Prompt</th>
                  <th className="px-4 py-3 font-medium">Generator</th>
                  <th className="px-4 py-3 font-medium">Version</th>
                  <th className="px-4 py-3 font-medium">State</th>
                  <th className="px-4 py-3 font-medium">Updated</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {prompts.map((prompt) => (
                  <tr key={prompt.id} className={prompt.isActive ? "bg-emerald-400/[0.06]" : undefined}>
                    <td data-label="Prompt" className="px-4 py-3">
                      <span className="font-medium text-foreground">{prompt.name}</span>
                      <span className="mt-1 block max-w-[220px] truncate font-mono text-[10px] text-foreground/35" title={prompt.code}>
                        {prompt.code}
                      </span>
                    </td>
                    <td data-label="Generator" className="px-4 py-3 text-foreground/70">{prompt.generatorKey?.replaceAll("_", " ") ?? "general"}</td>
                    <td data-label="Version" className="px-4 py-3 text-foreground/70">v{prompt.version}</td>
                    <td data-label="State" className="px-4 py-3">
                      {prompt.isActive ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-200">
                          <Check className="size-3" aria-hidden /> Active
                        </span>
                      ) : (
                        <span className="rounded-full border border-foreground/15 bg-foreground/5 px-2.5 py-1 text-xs text-foreground/50">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td data-label="Updated" className="px-4 py-3 text-xs text-foreground/55">{formatDate(prompt.updatedAt)}</td>
                    <td data-label="Actions" className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(prompt)}
                          disabled={busy}
                          aria-label={`Edit ${prompt.name} version ${prompt.version}`}
                          className="rounded-lg border border-foreground/15 p-2 text-foreground/60 transition hover:border-emerald-400/40 hover:text-emerald-200 disabled:opacity-40"
                        >
                          <Pencil className="size-3.5" aria-hidden />
                        </button>
                        <button
                          type="button"
                          onClick={() => void activate(prompt)}
                          disabled={!auth.ready || busy || prompt.isActive}
                          aria-label={`Activate ${prompt.name} version ${prompt.version}`}
                          className="rounded-lg border border-foreground/15 p-2 text-foreground/60 transition hover:border-sky-400/40 hover:text-sky-200 disabled:opacity-40"
                        >
                          <Check className="size-3.5" aria-hidden />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {mode && (
        <form onSubmit={submit} className="mt-5 rounded-2xl border border-foreground/15 bg-white/[0.03] p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {mode === "create" ? "Create prompt version" : `Edit ${editing?.name} v${editing?.version}`}
              </h3>
              <p className="mt-1 text-xs text-foreground/45">
                {mode === "edit" && (!editing?.systemPrompt || !editing?.userPromptTemplate)
                  ? "The prompt body is not included in the version list. Enter the replacement text below (at least 10 characters each)."
                  : "Prompt bodies are stored as plain text. Never include API keys or secrets."}
              </p>
            </div>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Close prompt form"
              className="rounded-lg border border-foreground/15 p-2 text-foreground/60"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Name *" htmlFor="ai-prompt-name">
              <input
                id="ai-prompt-name"
                value={form.name}
                onChange={(event) => change("name", event.target.value)}
                className={inputClass}
                maxLength={120}
              />
            </Field>
            <Field label="Generator key *" htmlFor="ai-prompt-generator" hint={mode === "edit" ? "Fixed for an existing version." : undefined}>
              <input
                id="ai-prompt-generator"
                list="ai-generator-keys"
                value={form.generatorKey}
                onChange={(event) => change("generatorKey", event.target.value)}
                className={inputClass}
                maxLength={60}
                disabled={mode === "edit"}
              />
              <datalist id="ai-generator-keys">
                {generatorKeys.map((key) => (
                  <option key={key} value={key} />
                ))}
              </datalist>
            </Field>
            <Field label="Category" htmlFor="ai-prompt-category" hint={mode === "edit" ? "Fixed for an existing version." : undefined}>
              <input
                id="ai-prompt-category"
                value={form.category}
                onChange={(event) => change("category", event.target.value)}
                className={inputClass}
                maxLength={40}
                disabled={mode === "edit"}
              />
            </Field>
            <label className="flex items-center gap-2 text-sm text-foreground/75">
              <input
                type="checkbox"
                checked={form.activate}
                onChange={(event) => change("activate", event.target.checked)}
                className="size-4 accent-emerald-400"
              />
              Activate this version on save
            </label>
            <div className="sm:col-span-2">
              <Field label="System prompt *" htmlFor="ai-prompt-system">
                <textarea
                  id="ai-prompt-system"
                  value={form.systemPrompt}
                  onChange={(event) => change("systemPrompt", event.target.value)}
                  rows={5}
                  className="w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
                  maxLength={8000}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="User prompt template *" htmlFor="ai-prompt-template" hint="Use {{placeholder}} tokens for runtime values.">
                <textarea
                  id="ai-prompt-template"
                  value={form.userPromptTemplate}
                  onChange={(event) => change("userPromptTemplate", event.target.value)}
                  rows={5}
                  className="w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 font-mono text-xs text-foreground outline-none focus:border-emerald-400/50"
                  maxLength={8000}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Description (optional)" htmlFor="ai-prompt-description">
                <textarea
                  id="ai-prompt-description"
                  value={form.description}
                  onChange={(event) => change("description", event.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
                  maxLength={2000}
                />
              </Field>
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={closeForm}
              className="rounded-xl border border-foreground/15 px-4 py-2.5 text-xs text-foreground/70"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!auth.ready || busy}
              className="rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-xs font-semibold text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? "Saving…" : mode === "create" ? "Create version" : "Save changes"}
            </button>
          </div>
        </form>
      )}
    </DeveloperCard>
  );
}
