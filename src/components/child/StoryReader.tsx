"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { ActivitySessionPrompt, ActivitySessionStatus } from "@/components/child/ActivitySessionPrompt";
import { speakText } from "@/components/child/SpeakButton";
import { StoryCover, StoryEnd, StoryStage, type StoryDirection } from "@/components/child/story/StoryStage";
import { useChildActivitySession } from "@/hooks/use-child-activity-session";
import { useStoryNarration } from "@/hooks/use-story-narration";
import { childActivitySessionSchemas } from "@/lib/child-activity-sessions";
import type { StoryData } from "@/lib/stories/types";

type StoryMode = "cover" | "reading" | "end";

type StorySessionState = {
  storyId: string;
  pageIndex: number;
  quizMode: boolean;
  answers: (string | null)[];
};

type StorySession = {
  loading: boolean;
  hasSavedSession: boolean;
  busy: boolean;
  message: string;
  savedState: StorySessionState | null;
  canSave: boolean;
  continueSession: (restore: (state: StorySessionState) => void) => void;
  startFresh: () => Promise<void>;
  save: (state: StorySessionState) => Promise<void>;
  complete: () => Promise<void>;
  allowSaving: () => void;
};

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

function StorySessionPrompt({
  story,
  session,
  savedState,
  onContinue,
}: {
  story: StoryData;
  session: StorySession;
  savedState: { storyId: string } | null;
  onContinue: () => void;
}) {
  return (
    <ActivitySessionPrompt
      title={savedState?.storyId === story.id ? story.title : "story"}
      loading={session.loading}
      hasSavedSession={session.hasSavedSession}
      busy={session.busy}
      message={session.message}
      onContinue={onContinue}
      onStartFresh={() => void session.startFresh()}
    />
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
  const [mode, setMode] = useState<StoryMode>("cover");
  const [autoPlay, setAutoPlay] = useState(false);
  const [direction, setDirection] = useState<StoryDirection>("next");
  const [muted, setMuted] = useState(false);
  const [quizMode, setQuizMode] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [score, setScore] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  const autoPlayRef = useRef(false);
  const mutedRef = useRef(false);
  const advanceRef = useRef<() => void>(() => {});
  const audioContextRef = useRef<AudioContext | null>(null);

  const updateAutoPlay = useCallback((next: boolean) => {
    autoPlayRef.current = next;
    setAutoPlay(next);
  }, []);

  /** Create or resume the WebAudio context inside a tap so later chimes are allowed. */
  const wakeChime = useCallback(() => {
    if (typeof window === "undefined" || typeof AudioContext === "undefined") return;
    try {
      const context = audioContextRef.current ?? new AudioContext();
      audioContextRef.current = context;
      if (context.state === "suspended") void context.resume();
    } catch {
      audioContextRef.current = null;
    }
  }, []);

  /** A soft two-note page-turn chime, generated instead of shipping an asset. */
  const playChime = useCallback(() => {
    if (mutedRef.current) return;
    const context = audioContextRef.current;
    if (!context || context.state !== "running") return;

    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(660, now);
    oscillator.frequency.exponentialRampToValueAtTime(990, now + 0.14);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.46);
  }, []);

  const advanceBridge = useCallback(() => advanceRef.current(), []);
  const {
    progress,
    wordIndex,
    source: narrationSource,
    speechUnavailable,
    start: startNarration,
    stop: stopNarration,
    setMuted: setNarrationMuted,
  } = useStoryNarration({ onFinished: advanceBridge });

  const currentPage = story.pages[pageIndex]!;

  const restoreSession = useCallback((saved: StorySessionState) => {
    if (saved.storyId !== story.id) return;
    const restoredAnswers: Record<number, string> = {};
    saved.answers.forEach((answer, index) => {
      if (answer && story.questions[index]?.options.includes(answer)) {
        restoredAnswers[index] = answer;
      }
    });
    stopNarration();
    updateAutoPlay(false);
    setPageIndex(Math.min(saved.pageIndex, Math.max(0, story.pages.length - 1)));
    setDirection("next");
    setQuizMode(saved.quizMode && story.questions.length > 0);
    setSelectedAnswers(restoredAnswers);
    setScore(null);
    setMessage("");
    setImageFailed(false);
    setMode("reading");
    setHasInteracted(true);
  }, [stopNarration, story, updateAutoPlay]);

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

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === "hidden" && autoPlayRef.current) {
        stopNarration();
        updateAutoPlay(false);
        setMessage("Story paused while you were away. Press Play to continue.");
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [stopNarration, updateAutoPlay]);

  useEffect(() => {
    const nextPage = story.pages[pageIndex + 1];
    if (!nextPage) return;
    const image = new window.Image();
    image.src = nextPage.image;
  }, [pageIndex, story.pages]);

  useEffect(() => {
    return () => {
      const context = audioContextRef.current;
      audioContextRef.current = null;
      if (context) void context.close();
    };
  }, []);

  const handleNarrationFinished = useCallback(() => {
    if (!autoPlayRef.current) return;

    const nextIndex = pageIndex + 1;
    if (nextIndex >= story.pages.length) {
      updateAutoPlay(false);
      playChime();
      setMode("end");
      setMessage("");
      return;
    }

    const nextPage = story.pages[nextIndex]!;
    setDirection("next");
    setPageIndex(nextIndex);
    setImageFailed(false);
    playChime();
    startNarration(nextPage.text, nextPage.audio);
  }, [pageIndex, playChime, startNarration, story.pages, updateAutoPlay]);

  useEffect(() => {
    advanceRef.current = handleNarrationFinished;
  }, [handleNarrationFinished]);

  const goToPage = useCallback((nextIndex: number, nextDirection: StoryDirection) => {
    const nextPage = story.pages[nextIndex];
    if (!nextPage) return;

    stopNarration();
    setDirection(nextDirection);
    setPageIndex(nextIndex);
    setImageFailed(false);
    setMessage("");
    setHasInteracted(true);

    if (autoPlayRef.current) {
      playChime();
      startNarration(nextPage.text, nextPage.audio);
    }
  }, [playChime, startNarration, stopNarration, story.pages]);

  const handlePrevious = useCallback(() => {
    if (pageIndex === 0) return;
    goToPage(pageIndex - 1, "prev");
  }, [goToPage, pageIndex]);

  const finishStory = useCallback(() => {
    stopNarration();
    updateAutoPlay(false);
    playChime();
    setMessage("");
    setMode("end");
  }, [playChime, stopNarration, updateAutoPlay]);

  const handleNext = useCallback(() => {
    if (pageIndex >= story.pages.length - 1) {
      finishStory();
      return;
    }
    goToPage(pageIndex + 1, "next");
  }, [finishStory, goToPage, pageIndex, story.pages.length]);

  const handlePause = useCallback(() => {
    stopNarration();
    updateAutoPlay(false);
    setMessage("Story paused. Press Play to keep listening.");
  }, [stopNarration, updateAutoPlay]);

  const handleResume = useCallback(() => {
    const page = story.pages[pageIndex];
    if (!page) return;
    updateAutoPlay(true);
    setMessage("");
    setHasInteracted(true);
    wakeChime();
    startNarration(page.text, page.audio, { immediate: true });
  }, [pageIndex, startNarration, story.pages, updateAutoPlay, wakeChime]);

  const startReading = useCallback((withNarration: boolean) => {
    const page = story.pages[pageIndex];
    if (!page) return;

    setMode("reading");
    setQuizMode(false);
    setDirection("next");
    setMessage("");
    setImageFailed(false);
    setHasInteracted(true);
    updateAutoPlay(withNarration);

    if (!withNarration) {
      stopNarration();
      return;
    }
    wakeChime();
    startNarration(page.text, page.audio, { immediate: true });
  }, [pageIndex, startNarration, stopNarration, story.pages, updateAutoPlay, wakeChime]);

  const handleReadAgain = useCallback(() => {
    const firstPage = story.pages[0];
    if (!firstPage) return;

    session.allowSaving();
    setPageIndex(0);
    setDirection("next");
    setSelectedAnswers({});
    setScore(null);
    setImageFailed(false);
    setHasInteracted(true);
    setQuizMode(false);
    setMode("reading");
    setMessage("");
    updateAutoPlay(true);
    wakeChime();
    startNarration(firstPage.text, firstPage.audio, { immediate: true });
  }, [session, startNarration, story.pages, updateAutoPlay, wakeChime]);

  const handleBackToCover = useCallback(() => {
    stopNarration();
    updateAutoPlay(false);
    setMode("cover");
    setMessage("");
  }, [stopNarration, updateAutoPlay]);

  const enterQuiz = useCallback(() => {
    stopNarration();
    updateAutoPlay(false);
    setHasInteracted(true);
    setQuizMode(true);
    setMessage("");
  }, [stopNarration, updateAutoPlay]);

  const handleMuteToggle = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    setNarrationMuted(next);

    const page = story.pages[pageIndex];
    if (mode === "reading" && page && autoPlayRef.current) {
      startNarration(page.text, page.audio, { immediate: true });
    }
  }, [mode, pageIndex, setNarrationMuted, startNarration, story.pages]);

  const handleWordTap = useCallback((word: string) => {
    stopNarration();
    updateAutoPlay(false);
    setMessage("");
    speakText(word);
  }, [stopNarration, updateAutoPlay]);

  const handleReplay = useCallback(() => {
    const page = story.pages[pageIndex];
    if (!page) return;
    setMessage("");
    setHasInteracted(true);
    wakeChime();
    startNarration(page.text, page.audio, { immediate: true });
  }, [pageIndex, startNarration, story.pages, wakeChime]);

  function continueSavedSession() {
    const saved = savedState;
    if (saved && saved.storyId !== story.id) {
      router.replace(`/child/abc-learning/stories/${encodeURIComponent(saved.storyId)}?resume=1`);
      return;
    }
    continueSession(restoreSession);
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
    stopNarration();
    session.allowSaving();
    updateAutoPlay(false);
    setMode("cover");
    setPageIndex(0);
    setDirection("next");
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
        <StorySessionPrompt
          story={story}
          session={session}
          savedState={savedState}
          onContinue={continueSavedSession}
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

  if (mode === "cover") {
    return (
      <section className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-card-border bg-card p-5 shadow-md sm:p-6">
        <StorySessionPrompt
          story={story}
          session={session}
          savedState={savedState}
          onContinue={continueSavedSession}
        />
        <StoryCover
          story={story}
          imageFailed={imageFailed}
          onImageError={() => setImageFailed(true)}
          onPlay={() => startReading(true)}
          onReadMyself={() => startReading(false)}
        />
        <ActivitySessionStatus message={session.message} />
        <StoryAttribution story={story} />
      </section>
    );
  }

  if (mode === "end") {
    return (
      <section className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-card-border bg-card p-5 shadow-md sm:p-6">
        <StorySessionPrompt
          story={story}
          session={session}
          savedState={savedState}
          onContinue={continueSavedSession}
        />
        <StoryEnd
          story={story}
          onTakeQuiz={enterQuiz}
          onReadAgain={handleReadAgain}
          onBackToCover={handleBackToCover}
        />
        <ActivitySessionStatus message={session.message} />
        <StoryAttribution story={story} />
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-card-border bg-card p-5 shadow-md sm:p-6">
      <StorySessionPrompt
        story={story}
        session={session}
        savedState={savedState}
        onContinue={continueSavedSession}
      />

      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="text-xs font-bold uppercase tracking-wide text-primary">{story.level}</span>
          <h1 className="text-2xl font-extrabold text-foreground">{story.title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-foreground/60">
            Page {pageIndex + 1} of {story.pages.length}
          </span>
          <button
            type="button"
            onClick={handleMuteToggle}
            aria-pressed={muted}
            aria-label={muted ? "Turn story sound on" : "Turn story sound off"}
            className="min-h-9 rounded-full border border-card-border bg-background px-3 text-lg hover:bg-foreground/5"
          >
            <span aria-hidden="true">{muted ? "🔇" : "🔊"}</span>
          </button>
          <button
            type="button"
            onClick={handleBackToCover}
            className="min-h-9 rounded-full border border-card-border bg-background px-3 text-xs font-bold text-foreground hover:bg-foreground/5"
          >
            Cover
          </button>
        </div>
      </header>

      <StoryStage
        page={currentPage}
        pageIndex={pageIndex}
        pageCount={story.pages.length}
        direction={direction}
        progress={progress}
        activeWordIndex={wordIndex}
        narrating={narrationSource !== null}
        imageFailed={imageFailed}
        title={story.title}
        onImageError={() => setImageFailed(true)}
        onReplay={handleReplay}
        onWordTap={handleWordTap}
      />

      {message && <p role="status" aria-live="polite" className="text-sm font-semibold text-primary">{message}</p>}
      {speechUnavailable && (
        <p role="status" aria-live="polite" className="text-sm font-semibold text-amber-200">
          This device has no local English voice available. Install a speech voice in device settings; the story can still continue.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-card-border pt-4">
        <button
          type="button"
          disabled={pageIndex === 0}
          onClick={handlePrevious}
          className="min-h-11 rounded-lg border border-card-border px-4 font-semibold text-foreground hover:bg-foreground/5 disabled:opacity-40"
        >
          ← Previous
        </button>
        <button
          type="button"
          onClick={autoPlay ? handlePause : handleResume}
          aria-pressed={autoPlay}
          className={`min-h-12 min-w-32 rounded-full px-6 font-bold shadow-sm transition ${
            autoPlay
              ? "bg-amber-600 text-white hover:bg-amber-500"
              : "bg-primary text-primary-foreground hover:opacity-90"
          }`}
        >
          {autoPlay ? "⏸ Pause" : "▶ Play"}
        </button>
        <button
          type="button"
          onClick={handleNext}
          className="min-h-11 rounded-lg bg-primary px-5 font-bold text-primary-foreground hover:opacity-90"
        >
          {pageIndex < story.pages.length - 1 ? "Next →" : "The End"}
        </button>
      </div>

      <p className="text-center text-xs text-foreground/50">
        {autoPlay
          ? "Story Time is reading to you. The pages turn on their own."
          : "Press Play to have the story read to you, or turn the pages yourself."}
      </p>

      <ActivitySessionStatus message={session.message} />
      <StoryAttribution story={story} />
    </section>
  );
}
