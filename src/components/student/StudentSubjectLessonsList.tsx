"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BookOpen } from "lucide-react";

import { OfflinePackButton } from "@/components/student/OfflinePackButton";
import type { LessonListItem } from "@/lib/student/dto";

const PAGE_SIZE = 10;

type StatusFilter = "all" | "not_started" | "in_progress" | "completed";

export function StudentSubjectLessonsList({
  lessons,
  subjectName,
  lessonsEnabled,
}: {
  lessons: LessonListItem[];
  subjectName: string;
  lessonsEnabled: boolean;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return lessons.filter((lesson) => {
      if (statusFilter !== "all" && lesson.status !== statusFilter) return false;
      if (
        term &&
        !lesson.title.toLowerCase().includes(term) &&
        !(lesson.description ?? "").toLowerCase().includes(term)
      ) {
        return false;
      }
      return true;
    });
  }, [lessons, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (!lessonsEnabled) {
    return (
      <p className="rounded-xl border border-card-border bg-card p-4 text-sm text-foreground">
        Lessons are currently paused by your parent.
      </p>
    );
  }

  if (lessons.length === 0) {
    return (
      <p className="rounded-xl border border-card-border bg-card p-4 text-sm text-foreground">
        No lessons are published for this subject and age group yet.
      </p>
    );
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={`Search ${lessons.length} lessons...`}
          aria-label={`Search ${subjectName} lessons`}
          className="min-h-10 flex-1 rounded-xl border border-card-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
        />
        <OfflinePackButton
          subjectName={`${subjectName} (Page ${safePage})`}
          lessons={pageItems.map((lesson) => ({ id: lesson.id, title: lesson.title }))}
        />
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter lessons by progress">
        {(
          [
            ["all", "All"],
            ["not_started", "Not started"],
            ["in_progress", "In progress"],
            ["completed", "Completed"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setStatusFilter(key);
              setPage(1);
            }}
            aria-pressed={statusFilter === key}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              statusFilter === key
                ? "bg-sky-400 text-primary-foreground"
                : "border border-card-border bg-card text-foreground hover:bg-surface"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {pageItems.length === 0 ? (
        <p className="rounded-xl border border-card-border bg-card p-4 text-sm text-foreground">
          No matching lessons found. Try clearing your search filter.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {pageItems.map((lesson) => (
            <li key={lesson.id}>
              <Link
                href={`/student/lessons/${lesson.id}`}
                className="flex items-center gap-3 rounded-xl border border-card-border bg-card p-3 transition hover:bg-surface"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/15 text-sky-600">
                  <BookOpen className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{lesson.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {lesson.estimatedMinutes} min · {lesson.xpReward} XP · {lesson.status.replace("_", " ")}
                  </p>
                </div>
                {lesson.isNew && (
                  <span className="rounded-full bg-rose-500/20 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-rose-600 ring-1 ring-rose-400/30">
                    New
                  </span>
                )}
                <span className="text-xs font-bold text-emerald-600">{lesson.progressPercent}%</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {filtered.length > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-foreground">
          <span>
            Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of{" "}
            {filtered.length} lessons
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-card-border bg-card px-3 py-1.5 font-semibold text-foreground disabled:opacity-40"
            >
              Previous
            </button>
            <span>
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-card-border bg-card px-3 py-1.5 font-semibold text-foreground disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
