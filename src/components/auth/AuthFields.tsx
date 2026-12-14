"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";

import { cn } from "@/lib/utils";

export const inputClass =
  "w-full rounded-xl border border-foreground/15 bg-foreground/5 px-4 py-3 text-sm text-foreground placeholder:text-foreground/30 outline-none transition focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/30";

/** Subtle rose border/ring for an input whose value was rejected. */
export const invalidInputClass =
  "border-rose-400/70 ring-1 ring-rose-400/20 focus:border-rose-400 focus:ring-rose-400/35";

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2" suppressHydrationWarning>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-foreground/80">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-foreground/45">{hint}</p>}
      {error && (
        <p
          id={`${htmlFor}-error`}
          role="alert"
          data-field-error
          className="text-xs text-rose-600"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({
  className,
  type,
  invalid,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const [revealed, setRevealed] = useState(false);
  const classes = cn(inputClass, invalid && invalidInputClass, className);
  const invalidProps = invalid ? { "aria-invalid": true } : {};

  if (type !== "password") {
    return (
      <input
        type={type}
        className={classes}
        {...invalidProps}
        {...props}
        suppressHydrationWarning
      />
    );
  }

  return (
    <div className="relative">
      <input
        type={revealed ? "text" : "password"}
        className={cn(classes, "pr-12")}
        {...invalidProps}
        {...props}
        suppressHydrationWarning
      />
      <button
        type="button"
        onClick={() => setRevealed((current) => !current)}
        aria-label={revealed ? "Hide password" : "Show password"}
        aria-pressed={revealed}
        title={revealed ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-foreground/45 transition hover:text-foreground/80"
      >
        {revealed ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  );
}

export function CheckboxField({
  id,
  checked,
  onChange,
  children,
  error,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  error?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm text-foreground/75">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="mt-0.5 size-4 shrink-0 accent-emerald-400"
          suppressHydrationWarning
        />
        <span className="leading-relaxed">{children}</span>
      </label>
      {error && <p className="ml-7 mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}

export function SubmitButton({
  children,
  disabled,
  busy,
}: {
  children: ReactNode;
  disabled?: boolean;
  busy?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={disabled || busy}
      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-6 py-3 text-sm font-semibold text-foreground shadow-lg shadow-emerald-500/25 transition hover:from-emerald-600 hover:to-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
      suppressHydrationWarning
    >
      {busy ? "Please wait…" : children}
    </button>
  );
}

export function Alert({
  tone = "info",
  children,
}: {
  tone?: "info" | "error" | "success";
  children: ReactNode;
}) {
  const tones = {
    info: "border-sky-400/30 bg-sky-400/10 text-sky-600",
    error: "border-rose-400/30 bg-rose-400/10 text-rose-600",
    success: "border-emerald-400/30 bg-emerald-400/10 text-emerald-600",
  };
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${tones[tone]}`}
    >
      {children}
    </div>
  );
}
