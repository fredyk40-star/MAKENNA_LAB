"use client";

import { useEffect, useMemo, useState } from "react";

import { SearchableSelect } from "@/components/developer/SearchableSelect";
import { loadOptions as loadDeveloperOptions, optionLabel } from "@/components/developer/ai-studio/api";
import type { OptionRecord } from "@/components/developer/ai-studio/types";
import { useAuthFetch } from "@/hooks/use-auth-fetch";

type QuizOption = OptionRecord & { title?: string | null };
type StudentOption = OptionRecord & {
  fullName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  username?: string | null;
};

function studentLabel(student: StudentOption): string {
  const name =
    student.fullName?.trim() ||
    [student.firstName, student.lastName].filter(Boolean).join(" ").trim() ||
    student.username?.trim();
  return name || optionLabel(student);
}

/**
 * Developer escape hatch for quizzes whose attempts block further retries or
 * question edits. Resetting deletes attempt history for the selected scope.
 */
export function QuizAttemptResetPanel() {
  const { post } = useAuthFetch();
  const [quizzes, setQuizzes] = useState<QuizOption[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [studentsUnavailable, setStudentsUnavailable] = useState(false);
  const [quizId, setQuizId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [allLearners, setAllLearners] = useState(true);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadOptions() {
      const [quizResult, studentResult] = await Promise.allSettled([
        loadDeveloperOptions("/api/developer/quizzes"),
        loadDeveloperOptions("/api/developer/students"),
      ]);
      if (!active) return;

      if (quizResult.status === "fulfilled") {
        setQuizzes(quizResult.value as QuizOption[]);
      } else {
        setError("Quizzes could not be loaded. Refresh and try again.");
      }
      if (studentResult.status === "fulfilled") {
        setStudents(studentResult.value as StudentOption[]);
      } else {
        setStudentsUnavailable(true);
      }
      setLoadingOptions(false);
    }
    void loadOptions();
    return () => {
      active = false;
    };
  }, []);

  const quizOptions = useMemo(
    () => quizzes.map((quiz) => ({
      id: quiz.id,
      label: `${quiz.title?.trim() || optionLabel(quiz)}${quiz.code ? ` · ${quiz.code}` : ""}`,
    })),
    [quizzes],
  );
  const studentOptions = useMemo(
    () => students.map((student) => ({ id: student.id, label: studentLabel(student) })),
    [students],
  );

  async function reset() {
    const quiz = quizzes.find((item) => item.id === quizId);
    if (!quiz) return;
    if (!allLearners && !studentId) {
      setError("Choose a learner or select all learners.");
      return;
    }

    const quizName = quiz.title?.trim() || optionLabel(quiz);
    const selectedStudent = students.find((student) => student.id === studentId);
    const scope = allLearners
      ? "every learner's"
      : selectedStudent
        ? `${studentLabel(selectedStudent)}'s`
        : "the selected learner's";
    const confirmed = window.confirm(
      `Reset attempts for "${quizName}"?\n\n` +
        `This permanently deletes ${scope} attempt history and answers. Maximum-attempt limits reset and question editing unlocks. ` +
        `XP, badges and certificates already earned are kept and will not be awarded again.`,
    );
    if (!confirmed) return;

    setResetting(true);
    setError(null);
    setNotice(null);
    try {
      const response = await post(
        `/api/developer/quizzes/${encodeURIComponent(quizId)}/attempts/reset`,
        allLearners ? {} : { childId: studentId },
      );
      if (!response.ok) {
        throw new Error(response.error?.message ?? "The attempts could not be reset.");
      }
      const result = response.result as { attemptsDeleted?: number; answersDeleted?: number } | undefined;
      const attempts = Number(result?.attemptsDeleted ?? 0);
      const answers = Number(result?.answersDeleted ?? 0);
      setNotice(
        attempts === 0
          ? `No recorded attempts were found for "${quizName}". Nothing was deleted.`
          : `Deleted ${attempts} attempt${attempts === 1 ? "" : "s"} and ${answers} answer${answers === 1 ? "" : "s"} for "${quizName}". The quiz can now be retried and its questions edited.`,
      );
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "The attempts could not be reset.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <section id="quiz-attempt-reset" className="space-y-4 rounded-2xl border border-rose-400/20 bg-rose-400/[0.04] p-5">
      <div>
        <h2 className="text-sm font-semibold text-foreground/85">Reset quiz attempts</h2>
        <p className="mt-1 text-sm text-foreground/55">
          Permanently delete recorded attempts so learners can retry and question editing unlocks. Earned XP,
          badges and certificates are kept. Reset one learner or every learner for a quiz.
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-600">{notice}</p>}
      {studentsUnavailable && (
        <p className="text-xs text-foreground/45">
          The learner list is unavailable with your current permissions. You can still reset every learner.
        </p>
      )}
      {loadingOptions ? (
        <p className="text-sm text-foreground/50">Loading quizzes and learners…</p>
      ) : (
        <div className="space-y-3">
          <div className="grid gap-4 lg:grid-cols-[minmax(14rem,1fr)_minmax(14rem,1fr)_auto] lg:items-end">
            <SearchableSelect
              id="quiz-attempt-reset-quiz"
              label="Quiz"
              value={quizId}
              options={quizOptions}
              onChange={(value) => {
                setQuizId(value);
                setError(null);
                setNotice(null);
              }}
              placeholder="Choose a quiz"
            />
            <SearchableSelect
              id="quiz-attempt-reset-student"
              label="Learner"
              value={allLearners ? "" : studentId}
              options={studentOptions}
              onChange={(value) => {
                setStudentId(value);
                setError(null);
                setNotice(null);
              }}
              placeholder={allLearners ? "Every learner" : "Choose a learner"}
              disabled={allLearners || studentsUnavailable}
            />
            <button
              type="button"
              onClick={() => void reset()}
              disabled={!quizId || resetting || (!allLearners && !studentId)}
              className="min-h-11 rounded-xl bg-rose-500 px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {resetting ? "Resetting…" : "Reset attempts"}
            </button>
          </div>
          <label className="flex items-center gap-2 text-sm text-foreground/70">
            <input
              type="checkbox"
              checked={allLearners}
              onChange={(event) => {
                setAllLearners(event.target.checked);
                if (event.target.checked) setStudentId("");
                setError(null);
                setNotice(null);
              }}
              className="size-4 accent-rose-400"
            />
            Every learner in this quiz
          </label>
        </div>
      )}
    </section>
  );
}
