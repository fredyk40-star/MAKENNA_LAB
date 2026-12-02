"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ActivitySessionPrompt, ActivitySessionStatus } from "@/components/child/ActivitySessionPrompt";
import { SpeakButton } from "@/components/child/SpeakButton";
import { useToast } from "@/components/ui/ToastProvider";
import { useChildActivitySession } from "@/hooks/use-child-activity-session";
import {
  DISCOVERY_DOMAINS,
  getDiscoveryExpeditionByIndex,
  queryDiscoveryExpeditions,
  TOTAL_DISCOVERY_ITEMS,
  type DiscoveryDomain,
  type DiscoveryExpedition,
} from "@/constants/discovery-catalog";
import {
  DISCOVERY_WORLD_TOPICS,
  type DiscoveryWorldTopicId,
} from "@/constants/discovery-world";
import { playChildFeedback } from "@/lib/child-feedback";
import {
  childActivitySessionSchemas,
  type ChildActivitySessionState,
} from "@/lib/child-activity-sessions";

const EXPEDITIONS_PER_PAGE = 9;
type DiscoverySessionState = ChildActivitySessionState<"discovery-world">;

export function DiscoveryWorld() {
  const toast = useToast();
  const session = useChildActivitySession("discovery-world", childActivitySessionSchemas["discovery-world"]);
  const { canSave, save } = session;
  const [hasInteracted, setHasInteracted] = useState(false);

  // Core 4 featured Discovery World topics
  const [selectedTopicId, setSelectedTopicId] = useState<DiscoveryWorldTopicId>("animals-plants");
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [activitySaved, setActivitySaved] = useState(false);
  const [savingActivity, setSavingActivity] = useState(false);
  const [activityMessage, setActivityMessage] = useState("");

  // 10,000-item Our World & Science Explorer state
  const [domain, setDomain] = useState<DiscoveryDomain>("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [activeExpedition, setActiveExpedition] = useState<DiscoveryExpedition>(() =>
    getDiscoveryExpeditionByIndex(0),
  );
  const [expAnswer, setExpAnswer] = useState<string | null>(null);
  const [expSavedIds, setExpSavedIds] = useState<Set<string>>(new Set());
  const [expMessage, setExpMessage] = useState("");

  const topic = DISCOVERY_WORLD_TOPICS.find((item) => item.id === selectedTopicId)!;
  const answeredCorrectly = selectedAnswer === topic.question.answer;

  const { items: expeditionPage, total, totalPages, page: safePage } = useMemo(
    () => queryDiscoveryExpeditions({ domain, search, page, pageSize: EXPEDITIONS_PER_PAGE }),
    [domain, search, page],
  );

  const restoreSession = useCallback((saved: DiscoverySessionState) => {
    const savedTopic = DISCOVERY_WORLD_TOPICS.find((item) => item.id === saved.featuredTopicId);
    const expedition = getDiscoveryExpeditionByIndex(saved.expeditionNumber - 1);
    setSelectedTopicId(saved.featuredTopicId);
    setSelectedAnswer(
      savedTopic?.question.choices.includes(saved.featuredAnswer ?? "")
        ? saved.featuredAnswer
        : null,
    );
    setActivitySaved(Boolean(saved.featuredSaved && saved.featuredAnswer === savedTopic?.question.answer));
    setDomain(saved.domain);
    setSearch(saved.search);
    setPage(saved.page);
    setActiveExpedition(expedition);
    setExpAnswer(
      expedition.question.choices.includes(saved.expeditionAnswer ?? "")
        ? saved.expeditionAnswer
        : null,
    );
    setExpSavedIds(saved.expeditionSaved && saved.expeditionAnswer === expedition.question.answer
      ? new Set([expedition.id])
      : new Set());
    setExpMessage("");
    setActivityMessage("");
    setHasInteracted(true);
  }, []);

  useEffect(() => {
    if (!hasInteracted || !canSave) return;
    const timeout = window.setTimeout(() => {
      void save({
        featuredTopicId: selectedTopicId,
        featuredAnswer: selectedAnswer,
        featuredSaved: activitySaved,
        domain,
        search,
        page: safePage,
        expeditionNumber: activeExpedition.number,
        expeditionAnswer: expAnswer,
        expeditionSaved: expSavedIds.has(activeExpedition.id),
      });
    }, 500);
    return () => window.clearTimeout(timeout);
  }, [
    activeExpedition,
    activitySaved,
    domain,
    expAnswer,
    expSavedIds,
    hasInteracted,
    safePage,
    search,
    selectedAnswer,
    selectedTopicId,
    canSave,
    save,
  ]);

  function chooseTopic(topicId: DiscoveryWorldTopicId) {
    setHasInteracted(true);
    setSelectedTopicId(topicId);
    setSelectedAnswer(null);
    setActivitySaved(false);
    setActivityMessage("");
  }

  async function chooseAnswer(answer: string) {
    setHasInteracted(true);
    setSelectedAnswer(answer);
    setActivityMessage("");
    if (answer !== topic.question.answer || activitySaved || savingActivity) return;

    setSavingActivity(true);
    try {
      const response = await fetch("/api/child/discovery/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ topicId: topic.id, answer }),
      });
      if (!response.ok) throw new Error("Discovery activity could not be saved.");
      setActivitySaved(true);
      setActivityMessage("Your learning streak has been updated.");
      playChildFeedback("celebrate");
      toast.celebrate("Great discovery! Learning streak updated.");
    } catch {
      setActivityMessage("Your answer is correct, but your streak could not be updated. Try again in a moment.");
    } finally {
      setSavingActivity(false);
    }
  }

  function selectExpedition(item: DiscoveryExpedition) {
    setHasInteracted(true);
    setActiveExpedition(item);
    setExpAnswer(null);
    setExpMessage("");
    playChildFeedback("tap");
  }

  function jumpToRandomExpedition() {
    const idx = Math.floor(Math.random() * TOTAL_DISCOVERY_ITEMS);
    const next = getDiscoveryExpeditionByIndex(idx);
    setDomain("All");
    setSearch("");
    setPage(Math.floor(idx / EXPEDITIONS_PER_PAGE) + 1);
    selectExpedition(next);
  }

  async function answerExpedition(choice: string) {
    setHasInteracted(true);
    setExpAnswer(choice);
    if (choice !== activeExpedition.question.answer) {
      setExpMessage("Good try! Read the science clue above and pick again.");
      return;
    }

    playChildFeedback("celebrate");
    if (expSavedIds.has(activeExpedition.id)) {
      setExpMessage("Great discovery! Try another science mission.");
      return;
    }

    try {
      const response = await fetch("/api/child/discovery/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ topicId: activeExpedition.id, answer: choice }),
      });
      if (!response.ok) throw new Error("Could not save streak.");
      setExpSavedIds((prev) => new Set(prev).add(activeExpedition.id));
      setExpMessage("Correct! Your science streak has been updated.");
      toast.celebrate(`Discovery #${activeExpedition.number} complete!`);
    } catch {
      setExpMessage("Correct! We could not update your learning streak. Reconnect and try again.");
    }
  }

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 py-4">
      <ActivitySessionPrompt
        title="Discovery World"
        loading={session.loading}
        hasSavedSession={session.hasSavedSession}
        busy={session.busy}
        message={session.message}
        onContinue={() => session.continueSession(restoreSession)}
        onStartFresh={() => void session.startFresh()}
      />
      <ActivitySessionStatus message={session.message} />
      <header className="rounded-3xl bg-gradient-to-br from-sky-500 via-teal-600 to-emerald-700 p-6 text-white shadow-lg sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wider text-white/85">
          Our World &amp; Science · {TOTAL_DISCOVERY_ITEMS.toLocaleString()} Explorations
        </p>
        <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Discovery World</h1>
        <p className="mt-3 max-w-2xl text-white/95">
          Explore plants, animals, weather, healthy habits, space, energy, and {TOTAL_DISCOVERY_ITEMS.toLocaleString()} science discoveries.
        </p>
      </header>

      {/* Core 4 featured Discovery World topics */}
      <section aria-labelledby="discovery-topic-heading">
        <h2 id="discovery-topic-heading" className="mb-3 text-xl font-extrabold text-foreground">
          Featured Discovery Themes
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {DISCOVERY_WORLD_TOPICS.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={savingActivity}
              aria-pressed={selectedTopicId === item.id}
              onClick={() => chooseTopic(item.id)}
              className={`min-h-28 rounded-2xl border p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                selectedTopicId === item.id
                  ? "border-emerald-400 bg-emerald-400/10"
                  : "border-card-border bg-card hover:bg-foreground/5"
              } disabled:cursor-not-allowed disabled:opacity-70`}
            >
              <span className="text-3xl" aria-hidden="true">{item.icon}</span>
              <span className="mt-2 block font-bold text-foreground">{item.title}</span>
              <span className="mt-1 block text-xs text-foreground/65">{item.description}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
        <div className="flex items-start gap-3">
          <span className="text-4xl" aria-hidden="true">{topic.icon}</span>
          <div>
            <h2 className="text-2xl font-extrabold text-foreground">{topic.title}</h2>
            <p className="mt-1 text-sm text-foreground/65">{topic.description}</p>
          </div>
        </div>

        <ul className="mt-5 grid gap-3 md:grid-cols-3">
          {topic.facts.map((fact) => (
            <li key={fact.title} className="rounded-2xl border border-card-border bg-background p-4">
              <span className="text-3xl" aria-hidden="true">{fact.icon}</span>
              <h3 className="mt-2 font-bold text-foreground">{fact.title}</h3>
              <p className="mt-1 text-sm leading-6 text-foreground/75">{fact.text}</p>
              <SpeakButton text={`${fact.title}. ${fact.text}`} label="Listen" />
            </li>
          ))}
        </ul>

        <div className="mt-6 rounded-2xl border border-sky-400/20 bg-sky-400/5 p-5">
          <h3 className="text-lg font-extrabold text-foreground">Try a discovery question</h3>
          <p className="mt-2 font-semibold text-foreground">{topic.question.prompt}</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {topic.question.choices.map((choice) => (
              <button
                key={choice}
                type="button"
                aria-pressed={selectedAnswer === choice}
                disabled={activitySaved || savingActivity}
                onClick={() => void chooseAnswer(choice)}
                className={`min-h-12 rounded-xl border px-4 py-2 text-left font-semibold transition ${
                  selectedAnswer === choice
                    ? choice === topic.question.answer
                      ? "border-emerald-500 bg-emerald-500/15 text-foreground"
                      : "border-rose-400 bg-rose-400/15 text-foreground"
                    : "border-card-border bg-surface text-foreground hover:bg-foreground/5"
                } disabled:cursor-not-allowed disabled:opacity-70`}
              >
                {choice}
              </button>
            ))}
          </div>
          {selectedAnswer ? (
            <p role="status" className="mt-4 rounded-xl bg-background/80 p-3 text-sm font-semibold text-foreground">
              {answeredCorrectly ? "Great discovery! " : "Good try! "}
              {topic.question.explanation}
              {savingActivity ? " Saving your learning streak…" : activityMessage ? ` ${activityMessage}` : ""}
            </p>
          ) : null}
        </div>
      </section>

      {/* 10,000-Item Our World & Science Library */}
      <section aria-labelledby="science-library-heading" className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-primary">
              Interactive Science Atlas · {TOTAL_DISCOVERY_ITEMS.toLocaleString()} Items
            </p>
            <h2 id="science-library-heading" className="mt-1 text-2xl font-extrabold text-foreground">
              Explore {TOTAL_DISCOVERY_ITEMS.toLocaleString()} Our World &amp; Science Cards
            </h2>
          </div>
          <button
            type="button"
            onClick={jumpToRandomExpedition}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground shadow transition hover:brightness-110"
          >
            <span aria-hidden="true">🎲</span>
            <span>Surprise Discovery</span>
          </button>
        </div>

        {/* Active expedition spotlight */}
        <article className="mt-4 rounded-2xl border border-primary/30 bg-background p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="text-4xl" aria-hidden="true">{activeExpedition.icon}</span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-primary">
                  #{activeExpedition.number} · {activeExpedition.domain}
                </p>
                <h3 className="text-xl font-extrabold text-foreground">{activeExpedition.title}</h3>
              </div>
            </div>
            <SpeakButton text={`${activeExpedition.title}. ${activeExpedition.fact}`} label="Read aloud" className="mt-0" />
          </div>

          <p className="mt-3 text-sm leading-6 text-foreground/80">{activeExpedition.fact}</p>

          <div className="mt-4 rounded-xl border border-card-border bg-card p-4">
            <p className="font-bold text-foreground">{activeExpedition.question.prompt}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {activeExpedition.question.choices.map((choice) => {
                const isSelected = expAnswer === choice;
                const isCorrect = choice === activeExpedition.question.answer;
                return (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => void answerExpedition(choice)}
                    aria-pressed={isSelected}
                    className={`min-h-12 rounded-xl border px-3 py-2 text-left text-sm font-semibold transition ${
                      isSelected
                        ? isCorrect
                          ? "border-emerald-500 bg-emerald-500/15 text-foreground"
                          : "border-rose-400 bg-rose-400/15 text-foreground"
                        : "border-surface-border bg-surface text-foreground hover:border-primary"
                    }`}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>
            {expAnswer && (
              <p role="status" className="mt-3 rounded-lg bg-background p-3 text-xs font-semibold text-foreground/85">
                {expMessage || activeExpedition.question.explanation}
              </p>
            )}
          </div>
        </article>

        {/* Search & Domain filters */}
        <div className="mt-5 space-y-3">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setHasInteracted(true);
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search 10,000 science discoveries (e.g. Cocoa, Rainbow, Magnet, #420)..."
            aria-label="Search Discovery World catalog"
            className="min-h-11 w-full rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-foreground/50"
          />

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter science domains">
            {DISCOVERY_DOMAINS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setHasInteracted(true);
                  setDomain(d);
                  setPage(1);
                }}
                aria-pressed={domain === d}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  domain === d
                    ? "bg-primary text-primary-foreground"
                    : "border border-card-border bg-background text-foreground/80 hover:bg-foreground/5"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        {/* Paginated cards */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {expeditionPage.map((item) => {
            const active = activeExpedition.id === item.id;
            const completed = expSavedIds.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectExpedition(item)}
                className={`flex flex-col rounded-2xl border p-4 text-left transition ${
                  active
                    ? "border-primary bg-primary/10 ring-2 ring-primary"
                    : "border-card-border bg-background hover:border-primary/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-2xl" aria-hidden="true">{item.icon}</span>
                  <span className="text-[11px] font-bold text-foreground/55">
                    #{item.number} {completed ? "✓" : ""}
                  </span>
                </div>
                <p className="mt-2 line-clamp-1 font-bold text-foreground">{item.title}</p>
                <p className="mt-1 line-clamp-2 text-xs text-foreground/65">{item.fact}</p>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-foreground/75">
          <span>
            Showing {total === 0 ? 0 : (safePage - 1) * EXPEDITIONS_PER_PAGE + 1}–
            {Math.min(safePage * EXPEDITIONS_PER_PAGE, total)} of {total.toLocaleString()} discoveries
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => {
                setHasInteracted(true);
                setPage((p) => Math.max(1, p - 1));
              }}
              className="min-h-9 rounded-lg border border-card-border bg-background px-3 py-1 font-bold text-foreground disabled:opacity-40"
            >
              ◀ Prev
            </button>
            <span>
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => {
                setHasInteracted(true);
                setPage((p) => Math.min(totalPages, p + 1));
              }}
              className="min-h-9 rounded-lg border border-card-border bg-background px-3 py-1 font-bold text-foreground disabled:opacity-40"
            >
              Next ▶
            </button>
          </div>
        </div>
      </section>

      <nav aria-label="Other learning worlds" className="flex flex-wrap justify-center gap-3">
        <Link
          href="/child/abc-learning"
          className="rounded-full border border-card-border bg-card px-5 py-3 text-sm font-semibold text-primary shadow-sm hover:bg-foreground/5"
        >
          ABC Learning World
        </Link>
        <Link
          href="/child/123-numbers"
          className="rounded-full border border-card-border bg-card px-5 py-3 text-sm font-semibold text-primary shadow-sm hover:bg-foreground/5"
        >
          123 Numbers World
        </Link>
      </nav>
    </main>
  );
}
