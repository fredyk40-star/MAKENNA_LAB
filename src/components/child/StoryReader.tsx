"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { ActivitySessionPrompt, ActivitySessionStatus } from "@/components/child/ActivitySessionPrompt";
import { useChildActivitySession } from "@/hooks/use-child-activity-session";
import { childActivitySessionSchemas } from "@/lib/child-activity-sessions";
import type { StoryData } from "@/lib/stories/types";

function StoryAttribution({ story }: { story: StoryData }) {
  if (!story.attribution) return null;

  return (
    <aside className="space-y-1 rounded-xl border border-card-border bg-background p-4 text-sm text-foreground/70">
      <h2 className="font-bold text-foreground">Book credits</h2>
      <p>{story.attribution.credit}</p>
      <p>
        License:{" "}
        <a className="font-semibold text-primary underline" href={story.attribution.url}>
          {story.attribution.license}
        </a>
      </p>
    </aside>
  );
}

export function StoryReader({
  story,
  resumeRequested = false,
}: {
  story: StoryData;
  resumeRequested?: boolean;
}) {
  const router = useRouter();
  const session = useChildActivitySession("story-reader", childActivitySessionSchemas["story-reader"]);
  const {
    canSave,
    continueSession,
    hasSavedSession,
    save,
    savedState,
  } = session;
  const [pageIndex, setPageIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [quizMode, setQuizMode] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [score, setScore] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playbackIdRef = useRef(0);
  const currentPage = story.pages[pageIndex]!;

  const restoreSession = useCallback((saved: {
    storyId: string;
    pageIndex: number;
    quizMode: boolean;
    answers: (string | null)[];
  }) => {
    if (saved.storyId !== story.id) return;
    const restoredAnswers: Record<number, string> = {};
    saved.answers.forEach((answer, index) => {
      if (answer && story.questions[index]?.options.includes(answer)) {
        restoredAnswers[index] = answer;
      }
    });
    setPageIndex(Math.min(saved.pageIndex, Math.max(0, story.pages.length - 1)));
    setQuizMode(saved.quizMode && story.questions.length > 0);
    setSelectedAnswers(restoredAnswers);
    setScore(null);
    setMessage("");
    setImageFailed(false);
    setHasInteracted(true);
  }, [story]);

  useEffect(() => {
    if (!resumeRequested || !hasSavedSession || !savedState || savedState.storyId !== story.id) return;
    continueSession(restoreSession);
  }, [continueSession, hasSavedSession, resumeRequested, restoreSession, savedState, story.id]);

  useEffect(() => {
    if (!hasInteracted || !canSave || score !== null) return;
    const timeout = window.setTimeout(() => {
      void save({
        storyId: story.id,
        pageIndex,
        quizMode,
        answers: story.questions.map((_, index) => selectedAnswers[index] ?? null),
      });
    }, 500);
    return () => window.clearTimeout(timeout);
  }, [canSave, hasInteracted, pageIndex, quizMode, save, score, selectedAnswers, story]);

  function continueSavedSession() {
    const saved = savedState;
    if (saved && saved.storyId !== story.id) {
      router.replace(`/child/abc-learning/stories/${encodeURIComponent(saved.storyId)}?resume=1`);
      return;
    }
    continueSession(restoreSession);
  }

  function stopAudio() {
    playbackIdRef.current += 1;
    audioRef.current?.pause();
    if (audioRef.current) audioRef.current.currentTime = 0;
    audioRef.current = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
  }

  useEffect(() => () => {
    playbackIdRef.current += 1;
    audioRef.current?.pause();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  function speakWithBrowser(text: string, playbackId: number) {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      typeof SpeechSynthesisUtterance === "undefined"
    ) {
      if (playbackIdRef.current === playbackId) {
        setIsPlaying(false);
        setMessage("Read-aloud audio is not available in this browser.");
      }
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-GB";
    utterance.rate = 0.85;
    utterance.onend = () => {
      if (playbackIdRef.current === playbackId) setIsPlaying(false);
    };
    utterance.onerror = () => {
      if (playbackIdRef.current !== playbackId) return;
      setIsPlaying(false);
      setMessage("The story narration could not be played. Please try again.");
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  function handleNarrate() {
    if (isPlaying) {
      stopAudio();
      return;
    }

    setHasInteracted(true);
    const playbackId = ++playbackIdRef.current;
    setMessage("");
    setIsPlaying(true);

    if (!currentPage.audio) {
      speakWithBrowser(currentPage.text, playbackId);
      return;
    }

    const audio = new Audio(currentPage.audio);
    let fallbackStarted = false;
    audioRef.current = audio;
    audio.onended = () => {
      if (playbackIdRef.current === playbackId) setIsPlaying(false);
    };
    const fallback = () => {
      if (fallbackStarted || playbackIdRef.current !== playbackId) return;
      fallbackStarted = true;
      speakWithBrowser(currentPage.text, playbackId);
    };
    audio.onerror = fallback;
    void audio.play().catch(fallback);
  }

  function showPage(nextIndex: number) {
    stopAudio();
    setImageFailed(false);
    setMessage("");
    setHasInteracted(true);
    setPageIndex(nextIndex);
  }

  function enterQuiz() {
    stopAudio();
    setHasInteracted(true);
    setQuizMode(true);
    setMessage("");
  }

  function handleQuizSubmit() {
    if (story.questions.some((_, index) => !selectedAnswers[index])) {
      setMessage("Choose an answer for each question before checking your quiz.");
      return;
    }
    const correct = story.questions.reduce(
      (count, question, index) => count + Number(selectedAnswers[index] === question.answer),
      0,
    );
    setScore(correct);
    setMessage("");
    void session.complete();
  }

  function resetStory() {
    stopAudio();
    session.allowSaving();
    setPageIndex(0);
    setQuizMode(false);
    setSelectedAnswers({});
    setScore(null);
    setMessage("");
    setImageFailed(false);
    setHasInteracted(false);
  }

  if (quizMode) {
    return (
      <section className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-card-border bg-card p-5 shadow sm:p-6">
        <ActivitySessionPrompt
          title={savedState?.storyId === story.id ? story.title : "story"}
          loading={session.loading}
          hasSavedSession={hasSavedSession}
          busy={session.busy}
          message={session.message}
          onContinue={continueSavedSession}
          onStartFresh={() => void session.startFresh()}
        />
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-primary">{story.level}</p>
          <h2 className="mt-1 text-2xl font-extrabold text-foreground">Quiz: {story.title}</h2>
        </div>

        {story.questions.map((question, questionIndex) => (
          <fieldset key={`${question.question}-${questionIndex}`} className="space-y-3 rounded-xl border border-card-border p-4">
            <legend className="px-1 font-semibold text-foreground">
              {questionIndex + 1}. {question.question}
            </legend>
            <div className="space-y-2">
              {question.options.map((option) => {
                const isSelected = selectedAnswers[questionIndex] === option;
                const isCorrect = score !== null && option === question.answer;
                const isWrong = score !== null && isSelected && !isCorrect;
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={score !== null}
                    aria-pressed={isSelected}
                    onClick={() => {
                      setHasInteracted(true);
                      setSelectedAnswers((previous) => ({ ...previous, [questionIndex]: option }));
                    }}
                    className={`min-h-11 w-full rounded-lg border px-4 py-2 text-left transition ${
                      isCorrect
                        ? "border-emerald-500 bg-emerald-500/10 font-semibold text-foreground"
                        : isWrong
                          ? "border-red-500 bg-red-500/10 text-foreground"
                          : isSelected
                            ? "border-primary bg-primary/10 text-foreground"
                            : "border-card-border bg-background text-foreground hover:bg-foreground/5"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}

        {message && <p role="status" aria-live="polite" className="text-sm font-semibold text-primary">{message}</p>}
        {score !== null ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-primary/10 p-4">
            <p className="text-lg font-bold text-foreground">
              You scored {score} out of {story.questions.length}!
            </p>
            <button type="button" onClick={resetStory} className="min-h-11 rounded-lg bg-primary px-4 font-bold text-primary-foreground">
              Read Again
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap justify-between gap-3">
            <button type="button" onClick={() => { setQuizMode(false); setMessage(""); }} className="min-h-11 rounded-lg border border-card-border px-4 font-semibold text-foreground hover:bg-foreground/5">
              Back to Story
            </button>
            <button type="button" onClick={handleQuizSubmit} className="min-h-11 rounded-lg bg-emerald-700 px-5 font-bold text-white hover:bg-emerald-600">
              Check Answers
            </button>
          </div>
        )}
        <ActivitySessionStatus message={session.message} />
        <StoryAttribution story={story} />
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-card-border bg-card p-5 shadow-md sm:p-6">
      <ActivitySessionPrompt
        title={savedState?.storyId === story.id ? story.title : "story"}
        loading={session.loading}
        hasSavedSession={hasSavedSession}
        busy={session.busy}
        message={session.message}
        onContinue={continueSavedSession}
        onStartFresh={() => void session.startFresh()}
      />
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-bold uppercase tracking-wide text-primary">{story.level}</span>
          <h1 className="text-2xl font-extrabold text-foreground">{story.title}</h1>
        </div>
        <span className="text-sm font-medium text-foreground/60">
          Page {pageIndex + 1} of {story.pages.length}
        </span>
      </header>

      <div className="flex h-64 items-center justify-center overflow-hidden rounded-xl border border-card-border bg-background">
        {imageFailed ? (
          <p role="status" className="px-4 text-center text-sm text-foreground/65">This story picture could not be loaded.</p>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- story assets are local files in public.
          <img
            src={currentPage.image}
            alt={`Illustration for page ${currentPage.pageNumber} of ${story.title}`}
            className="h-full w-full object-contain"
            onError={() => setImageFailed(true)}
          />
        )}
      </div>

      <p className="text-xl font-medium leading-relaxed text-foreground">{currentPage.text}</p>

      {message && <p role="status" aria-live="polite" className="text-sm font-semibold text-primary">{message}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-card-border pt-4">
        <button
          type="button"
          disabled={pageIndex === 0}
          onClick={() => showPage(pageIndex - 1)}
          className="min-h-11 rounded-lg border border-card-border px-4 font-semibold text-foreground hover:bg-foreground/5 disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          onClick={handleNarrate}
          aria-pressed={isPlaying}
          className="min-h-11 rounded-full bg-amber-600 px-5 font-bold text-white hover:bg-amber-500"
        >
          {isPlaying ? "Stop Voice" : "Read Aloud"}
        </button>
        {pageIndex < story.pages.length - 1 ? (
          <button type="button" onClick={() => showPage(pageIndex + 1)} className="min-h-11 rounded-lg bg-primary px-5 font-bold text-primary-foreground hover:opacity-90">
            Next Page
          </button>
        ) : (
          <button type="button" onClick={enterQuiz} className="min-h-11 rounded-lg bg-emerald-700 px-5 font-bold text-white hover:bg-emerald-600">
            Take Quiz
          </button>
        )}
      </div>
      <ActivitySessionStatus message={session.message} />
      <StoryAttribution story={story} />
    </section>
  );
}
