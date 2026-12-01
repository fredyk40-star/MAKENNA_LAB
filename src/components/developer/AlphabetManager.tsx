"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { DeveloperCard, DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

type Example = {
  id: string;
  word: string;
  description: string | null;
  imageUrl: string | null;
  audioUrl: string | null;
};

type Letter = {
  id: string;
  uppercase: string;
  lowercase: string;
  name: string;
  ipa: string;
  sortOrder: number;
  examples: Example[];
};

type LetterForm = {
  uppercase: string;
  lowercase: string;
  name: string;
  ipa: string;
  sortOrder: string;
};

type ExampleForm = {
  word: string;
  description: string;
  imageUrl: string;
  audioUrl: string;
};

type Toast = { tone: "success" | "error"; text: string };

type ListResponse = {
  ok?: boolean;
  letters?: Letter[];
  error?: { message?: string };
};

const EMPTY_LETTER: LetterForm = {
  uppercase: "",
  lowercase: "",
  name: "",
  ipa: "",
  sortOrder: "0",
};

const EMPTY_EXAMPLE: ExampleForm = {
  word: "",
  description: "",
  imageUrl: "",
  audioUrl: "",
};

const inputClass =
  "w-full rounded-xl border border-foreground/15 bg-card px-3 py-2 text-sm text-foreground outline-none placeholder:text-foreground/30 focus:border-emerald-400/50";

function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-foreground/55">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-foreground/40">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-rose-300">{error}</span>}
    </label>
  );
}

function letterFormFrom(letter: Letter): LetterForm {
  return {
    uppercase: letter.uppercase,
    lowercase: letter.lowercase,
    name: letter.name,
    ipa: letter.ipa,
    sortOrder: String(letter.sortOrder),
  };
}

function exampleFormFrom(example: Example): ExampleForm {
  return {
    word: example.word,
    description: example.description ?? "",
    imageUrl: example.imageUrl ?? "",
    audioUrl: example.audioUrl ?? "",
  };
}

export function AlphabetManager() {
  const { post, patch, del, ready, csrfError } = useAuthFetch();
  const [letters, setLetters] = useState<Letter[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const selectedIdRef = useRef("");
  const [creating, setCreating] = useState(false);

  const [letterForm, setLetterForm] = useState<LetterForm>(EMPTY_LETTER);
  const [letterErrors, setLetterErrors] = useState<Record<string, string>>({});
  const [busyLetter, setBusyLetter] = useState(false);

  const [exampleForm, setExampleForm] = useState<ExampleForm>(EMPTY_EXAMPLE);
  const [editingExampleId, setEditingExampleId] = useState<string | null>(null);
  const [exampleErrors, setExampleErrors] = useState<Record<string, string>>({});
  const [busyExample, setBusyExample] = useState(false);
  const [uploading, setUploading] = useState<"image" | "audio" | null>(null);

  const selected = letters.find((letter) => letter.id === selectedId) ?? null;

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/developer/alphabet", {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as ListResponse;
      const items = data.letters;
      if (!response.ok || data.ok === false || !Array.isArray(items)) {
        throw new Error(data.error?.message ?? "Unable to load alphabet content.");
      }
      const previousSelectedId = selectedIdRef.current;
      const nextSelected = items.find((letter) => letter.id === previousSelectedId) ?? items[0] ?? null;
      const nextSelectedId = nextSelected?.id ?? "";
      setLetters(items);
      selectedIdRef.current = nextSelectedId;
      setSelectedId(nextSelectedId);
      if (previousSelectedId !== nextSelectedId) {
        setLetterForm(nextSelected ? letterFormFrom(nextSelected) : EMPTY_LETTER);
      }
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Unable to load alphabet content.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  function resetExampleForm() {
    setEditingExampleId(null);
    setExampleForm(EMPTY_EXAMPLE);
    setExampleErrors({});
  }

  function selectLetter(id: string) {
    const letter = letters.find((item) => item.id === id);
    setCreating(false);
    selectedIdRef.current = id;
    setSelectedId(id);
    setLetterForm(letter ? letterFormFrom(letter) : EMPTY_LETTER);
    setLetterErrors({});
    resetExampleForm();
  }

  function startCreate() {
    setCreating(true);
    selectedIdRef.current = "";
    setSelectedId("");
    setLetterForm({ ...EMPTY_LETTER, sortOrder: String(letters.length) });
    setLetterErrors({});
    resetExampleForm();
  }

  function cancelCreate() {
    const first = letters[0] ?? null;
    setCreating(false);
    selectedIdRef.current = first?.id ?? "";
    setSelectedId(first?.id ?? "");
    setLetterForm(first ? letterFormFrom(first) : EMPTY_LETTER);
    setLetterErrors({});
  }

  function resetLetterForm() {
    if (creating) {
      cancelCreate();
      return;
    }
    if (selected) {
      setLetterForm(letterFormFrom(selected));
    }
    setLetterErrors({});
  }

  async function saveLetter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || busyLetter) return;
    if (!creating && !selectedId) return;

    setBusyLetter(true);
    setLetterErrors({});
    setToast(null);

    const payload = {
      uppercase: letterForm.uppercase.trim(),
      lowercase: letterForm.lowercase.trim(),
      name: letterForm.name.trim(),
      ipa: letterForm.ipa.trim(),
      sortOrder: Number(letterForm.sortOrder) || 0,
    };

    const result = creating
      ? await post("/api/developer/alphabet", payload)
      : await patch(`/api/developer/alphabet/${encodeURIComponent(selectedId)}`, payload);

    setBusyLetter(false);
    if (!result.ok) {
      setLetterErrors(result.error?.fields ?? {});
      setToast({ tone: "error", text: result.error?.message ?? "Unable to save the letter." });
      return;
    }

    const item = result.item as Letter | undefined;
    setToast({
      tone: "success",
      text: creating ? `Letter ${payload.uppercase || ""} created.` : "Letter updated.",
    });
    setCreating(false);
    if (item) {
      selectedIdRef.current = item.id;
      setSelectedId(item.id);
      setLetterForm(letterFormFrom(item));
    }
    await load();
  }

  async function deleteLetter() {
    if (!selected || !ready || busyLetter) return;
    if (!window.confirm(`Delete ${selected.uppercase}/${selected.lowercase} and all of its example words?`)) {
      return;
    }

    setBusyLetter(true);
    setToast(null);
    const result = await del(`/api/developer/alphabet/${encodeURIComponent(selected.id)}`);
    setBusyLetter(false);
    if (!result.ok) {
      setToast({ tone: "error", text: result.error?.message ?? "Unable to delete the letter." });
      return;
    }

    setToast({ tone: "success", text: `Letter ${selected.uppercase}/${selected.lowercase} deleted.` });
    selectedIdRef.current = "";
    setSelectedId("");
    setLetterForm(EMPTY_LETTER);
    setLetterErrors({});
    resetExampleForm();
    await load();
  }

  function startExampleEdit(example: Example) {
    setEditingExampleId(example.id);
    setExampleForm(exampleFormFrom(example));
    setExampleErrors({});
  }

  async function saveExample(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !ready || busyExample) return;

    setBusyExample(true);
    setExampleErrors({});
    setToast(null);

    const payload = {
      word: exampleForm.word.trim(),
      description: exampleForm.description.trim(),
      imageUrl: exampleForm.imageUrl.trim(),
      audioUrl: exampleForm.audioUrl.trim(),
    };

    const result = editingExampleId
      ? await patch(`/api/developer/alphabet/examples/${encodeURIComponent(editingExampleId)}`, payload)
      : await post(`/api/developer/alphabet/${encodeURIComponent(selected.id)}/examples`, payload);

    setBusyExample(false);
    if (!result.ok) {
      setExampleErrors(result.error?.fields ?? {});
      setToast({ tone: "error", text: result.error?.message ?? "Unable to save the example word." });
      return;
    }

    setToast({
      tone: "success",
      text: editingExampleId ? "Example word updated." : `Example word added to ${selected.uppercase}.`,
    });
    resetExampleForm();
    await load();
  }

  async function handleFileUpload(
    event: React.ChangeEvent<HTMLInputElement>,
    type: "image" | "audio",
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploading(type);
    setToast(null);
    try {
      const csrfResponse = await fetch("/api/auth/csrf", { cache: "no-store" });
      const csrfData = (await csrfResponse.json()) as { csrfToken?: string };
      const token = csrfData.csrfToken;
      if (!token) throw new Error("Could not initialise the security token.");
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", type === "image" ? "images" : "audio");
      const response = await fetch("/api/developer/alphabet/upload", {
        method: "POST",
        credentials: "include",
        headers: { "X-CSRF-Token": token },
        body: formData,
      });
      const data = (await response.json()) as { ok?: boolean; url?: string; error?: { message?: string } };
      if (!response.ok || !data.url) {
        throw new Error(data.error?.message ?? "Upload failed.");
      }
      if (type === "image") {
        setExampleForm((current) => ({ ...current, imageUrl: data.url! }));
      } else {
        setExampleForm((current) => ({ ...current, audioUrl: data.url! }));
      }
      setToast({ tone: "success", text: `${type === "image" ? "Image" : "Audio"} uploaded.` });
    } catch (caught) {
      setToast({ tone: "error", text: caught instanceof Error ? caught.message : "Upload failed." });
    } finally {
      setUploading(null);
    }
  }

  async function deleteExample(example: Example) {
    if (!ready || busyExample) return;
    if (!window.confirm(`Delete the example word "${example.word}"?`)) return;

    setBusyExample(true);
    setToast(null);
    const result = await del(`/api/developer/alphabet/examples/${encodeURIComponent(example.id)}`);
    setBusyExample(false);
    if (!result.ok) {
      setToast({ tone: "error", text: result.error?.message ?? "Unable to delete the example word." });
      return;
    }

    setToast({ tone: "success", text: `"${example.word}" deleted.` });
    if (editingExampleId === example.id) resetExampleForm();
    await load();
  }

  return (
    <div className="space-y-5">
      {toast && <Alert tone={toast.tone}>{toast.text}</Alert>}
      <DeveloperCsrfNotice csrfError={csrfError} />
      {loadError && <Alert tone="error">{loadError}</Alert>}

      <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
        <DeveloperCard
          title="Letters"
          description="Select a letter to edit it, or add a new one."
          action={
            <button
              type="button"
              onClick={startCreate}
              disabled={!ready}
              className="rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-3 py-2 text-xs font-semibold text-foreground shadow-lg shadow-emerald-500/20 disabled:opacity-40"
            >
              + Add letter
            </button>
          }
        >
          {loading ? (
            <div className="space-y-2">
              {[0, 1, 2, 3, 4].map((index) => (
                <div key={index} className="h-12 animate-pulse rounded-xl bg-foreground/5" />
              ))}
            </div>
          ) : letters.length === 0 ? (
            <DeveloperEmptyState
              title="No letters yet"
              description="Add the first letter, or run the alphabet seed to create A–Z."
            />
          ) : (
            <div className="max-h-[560px] space-y-1 overflow-y-auto pr-1">
              {letters.map((letter) => {
                const active = !creating && letter.id === selectedId;
                return (
                  <button
                    key={letter.id}
                    type="button"
                    onClick={() => selectLetter(letter.id)}
                    aria-pressed={active}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition ${
                      active
                        ? "border-emerald-400/40 bg-emerald-400/10"
                        : "border-transparent hover:bg-foreground/5"
                    }`}
                  >
                    <span className="text-lg font-bold text-foreground">{letter.uppercase}/{letter.lowercase}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-foreground/70">{letter.name}</span>
                    <span className="text-xs text-foreground/40">{letter.examples.length}</span>
                  </button>
                );
              })}
            </div>
          )}
        </DeveloperCard>

        <div className="space-y-5">
          {creating || selected ? (
            <DeveloperCard
              title={creating ? "New letter" : `${selected?.uppercase}/${selected?.lowercase}`}
              description={
                creating
                  ? "Add a letter and its sound to the child alphabet portal."
                  : `${selected?.name ?? ""} · ${selected?.examples.length ?? 0} example word(s)`
              }
            >
              <form onSubmit={saveLetter} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Uppercase" error={letterErrors.uppercase}>
                    <input
                      value={letterForm.uppercase}
                      onChange={(event) =>
                        setLetterForm({ ...letterForm, uppercase: event.target.value.slice(0, 1) })
                      }
                      className={inputClass}
                      maxLength={1}
                      placeholder="A"
                      required
                    />
                  </Field>
                  <Field label="Lowercase" error={letterErrors.lowercase}>
                    <input
                      value={letterForm.lowercase}
                      onChange={(event) =>
                        setLetterForm({ ...letterForm, lowercase: event.target.value.slice(0, 1) })
                      }
                      className={inputClass}
                      maxLength={1}
                      placeholder="a"
                      required
                    />
                  </Field>
                  <Field label="Letter name" error={letterErrors.name}>
                    <input
                      value={letterForm.name}
                      onChange={(event) => setLetterForm({ ...letterForm, name: event.target.value })}
                      className={inputClass}
                      placeholder="A"
                      required
                    />
                  </Field>
                  <Field label="Sound (IPA)" error={letterErrors.ipa} hint="For example /eɪ/">
                    <input
                      value={letterForm.ipa}
                      onChange={(event) => setLetterForm({ ...letterForm, ipa: event.target.value })}
                      className={inputClass}
                      placeholder="/eɪ/"
                      required
                    />
                  </Field>
                  <Field label="Sort order" error={letterErrors.sortOrder} hint="Lower numbers appear first.">
                    <input
                      type="number"
                      min={0}
                      value={letterForm.sortOrder}
                      onChange={(event) => setLetterForm({ ...letterForm, sortOrder: event.target.value })}
                      className={inputClass}
                    />
                  </Field>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={!ready || busyLetter}
                    className="rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2 text-sm font-semibold text-foreground shadow-lg shadow-emerald-500/20 disabled:opacity-40"
                  >
                    {busyLetter ? "Saving…" : creating ? "Create letter" : "Save letter"}
                  </button>
                  <button
                    type="button"
                    onClick={resetLetterForm}
                    disabled={busyLetter}
                    className="rounded-xl border border-foreground/15 bg-foreground/5 px-4 py-2 text-sm text-foreground/70 disabled:opacity-40"
                  >
                    {creating ? "Cancel" : "Reset"}
                  </button>
                  {!creating && selected && (
                    <button
                      type="button"
                      onClick={() => void deleteLetter()}
                      disabled={!ready || busyLetter}
                      className="ml-auto rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-2 text-sm font-medium text-rose-200 disabled:opacity-40"
                    >
                      Delete letter
                    </button>
                  )}
                </div>
              </form>
            </DeveloperCard>
          ) : (
            <DeveloperEmptyState
              title="Select a letter"
              description="Choose a letter from the list to edit its details and example words."
            />
          )}

          {selected && !creating && (
            <DeveloperCard
              title="Example words"
              description="Add the words children see in vocabulary, phonics and letter pages."
            >
              {selected.examples.length === 0 ? (
                <p className="rounded-xl border border-dashed border-foreground/15 bg-white/[0.02] p-4 text-sm text-foreground/50">
                  No example words yet. Add one below.
                </p>
              ) : (
                <ul className="divide-y divide-white/5 overflow-hidden rounded-xl border border-foreground/10">
                  {selected.examples.map((example) => (
                    <li
                      key={example.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground/85">{example.word}</p>
                        {example.description && (
                          <p className="text-xs text-foreground/50">{example.description}</p>
                        )}
                        <div className="mt-1 flex gap-2 text-[10px] uppercase tracking-wide text-foreground/35">
                          {example.imageUrl && <span>Image</span>}
                          {example.audioUrl && <span>Audio</span>}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => startExampleEdit(example)}
                          disabled={busyExample}
                          className="rounded-lg border border-foreground/15 bg-foreground/5 px-3 py-1.5 text-xs text-foreground/70 disabled:opacity-40"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteExample(example)}
                          disabled={!ready || busyExample}
                          className="rounded-lg border border-rose-400/30 bg-rose-400/10 px-3 py-1.5 text-xs text-rose-200 disabled:opacity-40"
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <form onSubmit={saveExample} className="mt-4 space-y-3 rounded-xl border border-foreground/10 bg-foreground/5 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground/80">
                    {editingExampleId ? "Edit example word" : "Add example word"}
                  </h3>
                  {editingExampleId && (
                    <button
                      type="button"
                      onClick={resetExampleForm}
                      className="text-xs font-medium text-foreground/55 hover:text-foreground"
                    >
                      Cancel edit
                    </button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Word" error={exampleErrors.word}>
                    <input
                      value={exampleForm.word}
                      onChange={(event) => setExampleForm({ ...exampleForm, word: event.target.value })}
                      className={inputClass}
                      placeholder="Apple"
                      required
                    />
                  </Field>
                  <Field label="Description" error={exampleErrors.description}>
                    <input
                      value={exampleForm.description}
                      onChange={(event) =>
                        setExampleForm({ ...exampleForm, description: event.target.value })
                      }
                      className={inputClass}
                      placeholder="A crunchy fruit"
                    />
                  </Field>
                  <Field label="Image URL" error={exampleErrors.imageUrl} hint="Optional. Relative paths are allowed.">
                    <div className="flex gap-2">
                      <input
                        value={exampleForm.imageUrl}
                        onChange={(event) => setExampleForm({ ...exampleForm, imageUrl: event.target.value })}
                        className={inputClass}
                        placeholder="/images/apple.png"
                      />
                      <label className="flex cursor-pointer items-center rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2 text-xs font-medium text-foreground/70 hover:bg-foreground/10">
                        {uploading === "image" ? "…" : "Upload"}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={uploading !== null}
                          onChange={(event) => void handleFileUpload(event, "image")}
                        />
                      </label>
                    </div>
                  </Field>
                  <Field label="Audio URL" error={exampleErrors.audioUrl} hint="Optional MP3 or audio file URL.">
                    <div className="flex gap-2">
                      <input
                        value={exampleForm.audioUrl}
                        onChange={(event) => setExampleForm({ ...exampleForm, audioUrl: event.target.value })}
                        className={inputClass}
                        placeholder="/audio/apple.mp3"
                      />
                      <label className="flex cursor-pointer items-center rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2 text-xs font-medium text-foreground/70 hover:bg-foreground/10">
                        {uploading === "audio" ? "…" : "Upload"}
                        <input
                          type="file"
                          accept="audio/*"
                          className="hidden"
                          disabled={uploading !== null}
                          onChange={(event) => void handleFileUpload(event, "audio")}
                        />
                      </label>
                    </div>
                  </Field>
                </div>

                <button
                  type="submit"
                  disabled={!ready || busyExample}
                  className="rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2 text-sm font-semibold text-foreground shadow-lg shadow-emerald-500/20 disabled:opacity-40"
                >
                  {busyExample ? "Saving…" : editingExampleId ? "Save example" : "Add example"}
                </button>
              </form>
            </DeveloperCard>
          )}
        </div>
      </div>
    </div>
  );
}
