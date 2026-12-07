"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

type SearchOption = { id: string; label: string };

const triggerClass =
  "flex min-h-11 w-full min-w-0 flex-nowrap items-center justify-between gap-3 rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-left text-sm text-foreground outline-none transition focus:border-emerald-400/50 disabled:cursor-not-allowed disabled:opacity-50";
const panelClass =
  "absolute left-0 z-50 w-full max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-foreground/15 bg-slate-950 shadow-xl";
const searchClass =
  "w-full min-w-0 rounded-lg border border-foreground/15 bg-card py-2 pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-foreground/35 focus:border-emerald-400/50";
const nativeSelectClass =
  "min-h-11 w-full min-w-0 rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50 disabled:cursor-not-allowed disabled:opacity-50";
export const SEARCHABLE_SELECT_OPTION_THRESHOLD = 10;

function parseOptionLabel(label: string): { label: string; status: string | null } {
  const match = label.match(/^(.*)\s+\(([^()]+)\)\s*$/);
  if (!match) return { label, status: null };
  const status = match[2].trim();
  if (!status) return { label, status: null };
  return { label: match[1].trim(), status };
}

function useDropdownDirection(
  open: boolean,
  rootRef: React.RefObject<HTMLDivElement | null>,
) {
  const [openUpward, setOpenUpward] = useState(false);

  useEffect(() => {
    if (!open) return;
    const update = () => {
      const el = rootRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const spaceBelow = viewportHeight - rect.bottom;
      const spaceAbove = rect.top;
      const nearBottom = rect.top > viewportHeight * 0.6;
      setOpenUpward((nearBottom || spaceBelow < 280) && spaceAbove > spaceBelow);
    };

    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, [open, rootRef]);

  return openUpward;
}

export function optionCountNeedsSearch(optionCount: number): boolean {
  return optionCount > SEARCHABLE_SELECT_OPTION_THRESHOLD;
}

function useDismissOnOutsideClick(
  open: boolean,
  rootRef: React.RefObject<HTMLDivElement | null>,
  close: () => void,
) {
  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        close();
      }
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [close, open, rootRef]);
}

export function SearchableSelect({
  id,
  label,
  value,
  options,
  onChange,
  placeholder,
  disabled = false,
  allowClear = true,
  className = triggerClass,
}: {
  id: string;
  label: string;
  value: string;
  options: SearchOption[];
  onChange: (value: string) => void;
  placeholder: string;
  disabled?: boolean;
  allowClear?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.id === value);
  const selectedParts = selected ? parseOptionLabel(selected.label) : null;
  const filteredOptions = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return search
      ? options.filter((option) => option.label.toLocaleLowerCase().includes(search))
      : options;
  }, [options, query]);
  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);

  useDismissOnOutsideClick(open, rootRef, close);
  const openUpward = useDropdownDirection(open, rootRef);

  return (
    <div ref={rootRef} className="relative min-w-0 w-full">
      <button
        id={id}
        type="button"
        className={className}
        disabled={disabled}
        aria-label={`${label}: ${selected?.label ?? placeholder}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-options`}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "Escape") close();
        }}
      >
        <span className={`flex min-w-0 flex-1 items-center gap-2 ${selected ? "" : "text-foreground/45"}`}>
          <span className="min-w-0 flex-1 truncate">
            {selectedParts?.label ?? placeholder}
          </span>
          {selectedParts?.status && (
            <span className="hidden shrink-0 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-medium capitalize text-emerald-200 sm:inline-flex">
              {selectedParts.status}
            </span>
          )}
        </span>
        <ChevronDown className="size-4 shrink-0 text-foreground/45" aria-hidden />
      </button>
      {open && !disabled && (
        <div className={`${panelClass} ${openUpward ? "bottom-full mb-1 top-auto" : "top-full mt-1"}`}>
          <div className="border-b border-foreground/10 p-2">
            <label className="relative block">
              <span className="sr-only">Search {label}</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground/40" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={`Search ${label.toLocaleLowerCase()}…`}
                className={searchClass}
              />
            </label>
          </div>
          <ul
            id={`${id}-options`}
            role="listbox"
            aria-label={label}
            className="max-h-[min(50dvh,16rem)] overflow-y-auto overscroll-contain p-1"
            style={{ paddingBottom: "max(0.25rem, env(safe-area-inset-bottom))" }}
          >
            {allowClear && value && (
              <li role="none">
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => {
                    onChange("");
                    close();
                  }}
                  className="w-full rounded-lg px-3 py-2 text-left text-sm text-foreground/55 transition hover:bg-white/10"
                >
                  Clear selection
                </button>
              </li>
            )}
            {filteredOptions.map((option) => {
              const parts = parseOptionLabel(option.label);
              return (
                <li key={option.id} role="none">
                  <button
                    type="button"
                    role="option"
                    aria-selected={option.id === value}
                    onClick={() => {
                      onChange(option.id);
                      close();
                    }}
                    className="flex min-h-9 w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm text-foreground transition hover:bg-white/10 aria-selected:bg-emerald-400/10 aria-selected:text-emerald-100 sm:py-2"
                  >
                    <Check
                      className={`size-4 shrink-0 ${option.id === value ? "opacity-100" : "opacity-0"}`}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1 break-words">{parts.label}</span>
                    {parts.status && (
                      <span className="shrink-0 rounded-full bg-foreground/8 px-2 py-0.5 text-[10px] font-medium capitalize text-foreground/60">
                        {parts.status}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
            {filteredOptions.length === 0 && (
              <li className="px-3 py-3 text-sm text-foreground/45">No matches found.</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

export function AdaptiveSelect({
  id,
  label,
  value,
  options,
  onChange,
  placeholder,
  disabled = false,
  required = false,
  className = nativeSelectClass,
}: {
  id: string;
  label: string;
  value: string;
  options: SearchOption[];
  onChange: (value: string) => void;
  placeholder: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}) {
  if (optionCountNeedsSearch(options.length)) {
    return (
      <SearchableSelect
        id={id}
        label={label}
        value={value}
        options={options}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        allowClear={!required}
        className={className}
      />
    );
  }

  return (
    <select
      id={id}
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={className}
      disabled={disabled}
      required={required}
    >
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option.id} value={option.id}>{option.label}</option>
      ))}
    </select>
  );
}

export function SearchableMultiSelect({
  id,
  label,
  values,
  options,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  values: string[];
  options: SearchOption[];
  onChange: (values: string[]) => void;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const selectedOptions = options.filter((option) => values.includes(option.id));
  const filteredOptions = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return search
      ? options.filter((option) => option.label.toLocaleLowerCase().includes(search))
      : options;
  }, [options, query]);
  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);

  useDismissOnOutsideClick(open, rootRef, close);

  function toggle(value: string) {
    onChange(
      values.includes(value)
        ? values.filter((item) => item !== value)
        : [...values, value],
    );
  }

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        id={id}
        type="button"
        className={triggerClass}
        aria-label={`${label}: ${values.length} selected`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-options`}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "Escape") close();
        }}
      >
        <span className={`min-w-0 flex-1 truncate ${values.length ? "" : "text-foreground/45"}`}>
          {values.length
            ? `${values.length} ${label.toLocaleLowerCase()} selected${selectedOptions.length ? ` · ${selectedOptions.map((option) => option.label).join(", ")}` : ""}`
            : placeholder}
        </span>
        <ChevronDown className="size-4 shrink-0 text-foreground/45" aria-hidden />
      </button>
      {open && (
        <div className={panelClass}>
          <div className="flex items-center gap-2 border-b border-foreground/10 p-2">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search {label}</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground/40" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={`Search ${label.toLocaleLowerCase()}…`}
                className={searchClass}
              />
            </label>
            {values.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="shrink-0 rounded-lg px-2 py-2 text-xs text-foreground/55 transition hover:bg-white/10 hover:text-foreground"
              >
                Clear
              </button>
            )}
          </div>
          <ul
            id={`${id}-options`}
            role="listbox"
            aria-label={label}
            aria-multiselectable="true"
            className="max-h-[min(50vh,20rem)] overflow-y-auto overscroll-contain p-1"
          >
            {filteredOptions.map((option) => {
              const isSelected = values.includes(option.id);
              return (
                <li key={option.id} role="none">
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => toggle(option.id)}
                    className="flex min-h-10 w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-foreground transition hover:bg-white/10 aria-selected:bg-emerald-400/10"
                  >
                    <span className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border ${isSelected ? "border-emerald-300 bg-emerald-400 text-emerald-950" : "border-foreground/35"}`}>
                      {isSelected && <Check className="size-3" aria-hidden />}
                    </span>
                    <span className="min-w-0 break-words">{option.label}</span>
                  </button>
                </li>
              );
            })}
            {filteredOptions.length === 0 && (
              <li className="px-3 py-3 text-sm text-foreground/45">No matches found.</li>
            )}
          </ul>
          <div className="border-t border-foreground/10 p-2 text-right">
            <button type="button" onClick={close} className="rounded-lg bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-100">
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
