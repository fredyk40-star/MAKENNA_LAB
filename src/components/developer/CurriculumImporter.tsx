"use client";

import { useState } from "react";
import { Upload } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

type ImportResult = {
  importId: string | null;
  curriculumId: string;
  rowCount: number;
  createdCount: number;
  duplicateCount: number;
  errorCount: number;
  errors: Array<{ row: number; message: string }>;
};

const REQUIRED_COLUMNS = [
  "framework", "version", "sourceReference", "sourceUrl",
  "educationLevelCode", "educationLevelName", "classCode", "className",
  "subjectCode", "subjectName", "strandCode", "strandName",
  "subStrandCode", "subStrandName", "contentStandardCode", "contentStandard",
  "indicatorCode", "indicator", "learningObjectiveCode", "learningObjective",
];

export function CurriculumImporter() {
  const { post, ready, csrfError } = useAuthFetch();
  const [csv, setCsv] = useState("");
  const [dryRun, setDryRun] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  async function loadFile(file: File | undefined) {
    if (!file) return;
    setCsv(await file.text());
    setResult(null);
    setError(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    setResult(null);
    const response = await post("/api/developer/curriculum/import", { csv, dryRun });
    setBusy(false);
    if (!response.ok) {
      setError(response.error?.message ?? "The import could not be completed.");
      return;
    }
    setResult(response.result as ImportResult);
  }

  return (
    <div className="space-y-5">
      <DeveloperCsrfNotice csrfError={csrfError} />

      <form onSubmit={submit} className="space-y-5 rounded-2xl border border-foreground/10 bg-white/[0.03] p-5">
        <div>
          <label htmlFor="curriculum-csv" className="block text-sm font-medium text-foreground/80">
            Controlled curriculum CSV
          </label>
          <p className="mt-1 text-xs text-foreground/45">
            Every row must carry its own source reference. MAKENNA LAB validates codes and duplicates, and never
            invents official NaCCA/GES identifiers.
          </p>
          <textarea
            id="curriculum-csv"
            value={csv}
            onChange={(event) => setCsv(event.target.value)}
            rows={14}
            placeholder={`${REQUIRED_COLUMNS.join(",")}\n...`}
            className="mt-3 w-full rounded-xl border border-foreground/15 bg-card p-3 font-mono text-xs text-foreground outline-none placeholder:text-foreground/25 focus:border-emerald-400/50"
          />
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-foreground/70">
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => void loadFile(event.target.files?.[0])}
              className="hidden"
              id="curriculum-file"
            />
            <span className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-4 py-2.5">
              <Upload className="size-4" aria-hidden /> Choose CSV file
            </span>
          </label>
          <label className="flex items-center gap-2 text-sm text-foreground/70">
            <input
              type="checkbox"
              checked={dryRun}
              onChange={(event) => setDryRun(event.target.checked)}
              className="size-4 rounded border-foreground/20 bg-card"
            />
            Validate only (dry run)
          </label>
          <button
            type="submit"
            disabled={!ready || busy || csv.trim().length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-foreground shadow-lg shadow-emerald-500/20 disabled:opacity-40"
          >
            {busy ? "Validating…" : dryRun ? "Validate import" : "Run import"}
          </button>
        </div>

        <details className="text-xs text-foreground/45">
          <summary className="cursor-pointer text-foreground/60">Required columns</summary>
          <p className="mt-2 font-mono leading-relaxed">{REQUIRED_COLUMNS.join(", ")}</p>
        </details>
      </form>

      {error && <Alert tone="error">{error}</Alert>}

      {result && (
        <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-5">
          <p className="font-semibold text-emerald-200">
            {dryRun ? "Validation complete" : "Import complete"}
          </p>
          <dl className="mt-3 grid gap-3 text-sm text-foreground/70 sm:grid-cols-4">
            <div><dt className="text-foreground/40">Rows</dt><dd>{result.rowCount}</dd></div>
            <div><dt className="text-foreground/40">Created</dt><dd>{result.createdCount}</dd></div>
            <div><dt className="text-foreground/40">Duplicates</dt><dd>{result.duplicateCount}</dd></div>
            <div><dt className="text-foreground/40">Errors</dt><dd>{result.errorCount}</dd></div>
          </dl>
          {result.errors.length > 0 && (
            <ul className="mt-4 space-y-1 text-sm text-rose-200">
              {result.errors.slice(0, 25).map((item, index) => (
                <li key={`${item.row}-${index}`}>Row {item.row}: {item.message}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
