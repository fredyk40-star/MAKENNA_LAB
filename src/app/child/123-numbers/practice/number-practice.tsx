"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { ActivitySessionPrompt, ActivitySessionStatus } from "@/components/child/ActivitySessionPrompt";
import { speakText } from "@/components/child/SpeakButton";
import { useAutoSpeak } from "@/hooks/use-auto-speak";
import { useChildActivitySession } from "@/hooks/use-child-activity-session";
import { useGestures } from "@/hooks/use-gestures";
import { childActivitySessionSchemas } from "@/lib/child-activity-sessions";
import { calculateMoneyChange, calculateMoneyTotal, numberToWords, saveNumberProgress } from "@/lib/child-numbers";

const topics = [
  { key: "counting", label: "Counting" },
  { key: "names", label: "Number Names" },
  { key: "operations", label: "Addition & Subtraction" },
  { key: "shapes", label: "Shapes" },
  { key: "money", label: "Ghana Cedi Money" },
] as const;

type Topic = (typeof topics)[number]["key"];
type QuizQuestion = { prompt: string; answer: string; choices: string[]; visual?: string };

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(values: readonly T[]): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]!] = [shuffled[swapIndex]!, shuffled[index]!];
  }
  return shuffled;
}

function numberChoices(answer: number, max = 20): string[] {
  const choices = new Set([answer]);
  for (const candidate of [answer - 1, answer + 1, answer + 2, answer - 2, 0, max]) {
    if (candidate >= 0 && candidate <= max && choices.size < 4) choices.add(candidate);
  }
  for (let candidate = 0; choices.size < 4 && candidate <= max; candidate += 1) choices.add(candidate);
  return shuffle([...choices].map(String));
}

function formatMoney(pesewas: number): string {
  const cedis = Math.floor(pesewas / 100);
  const remainder = pesewas % 100;
  return remainder ? `GH₵ ${cedis}.${String(remainder).padStart(2, "0")}` : `GH₵ ${cedis}`;
}

function moneyOptions(answer: number): string[] {
  const candidates = new Set([answer, answer + 100, answer - 100, answer + 200, answer - 200].filter((value) => value >= 0));
  for (let amount = 0; candidates.size < 4; amount += 100) candidates.add(amount);
  return shuffle([...candidates].map(formatMoney));
}

function makeQuestion(topic: Topic): QuizQuestion {
  if (topic === "counting") {
    const count = randomInt(1, 10);
    return {
      prompt: `How many mangoes can you see?`,
      answer: String(count),
      choices: numberChoices(count, 10),
      visual: "🥭 ".repeat(count),
    };
  }
  if (topic === "names") {
    const number = randomInt(0, 20);
    const choices = new Set([number]);
    while (choices.size < 4) choices.add(randomInt(0, 20));
    return {
      prompt: `Which number is "${numberToWords(number)}"?`,
      answer: String(number),
      choices: shuffle([...choices].map(String)),
    };
  }
  if (topic === "operations") {
    const addition = Math.random() < 0.5;
    const left = randomInt(0, 10);
    const right = randomInt(0, addition ? 10 - left : left);
    const answer = addition ? left + right : left - right;
    return {
      prompt: `What is ${left} ${addition ? "+" : "−"} ${right}?`,
      answer: String(answer),
      choices: numberChoices(answer, 20),
    };
  }
  if (topic === "shapes") {
    const shapes = [
      { name: "circle", corners: 0 },
      { name: "triangle", corners: 3 },
      { name: "square", corners: 4 },
      { name: "rectangle", corners: 4 },
      { name: "star", corners: 10 },
    ] as const;
    const shape = shapes[randomInt(0, shapes.length - 1)]!;
    return {
      prompt: `How many corners does the ${shape.name} have?`,
      answer: String(shape.corners),
      choices: numberChoices(shape.corners, 10),
      visual: shape.name === "circle" ? "🔵" : shape.name === "triangle" ? "🔺" : shape.name === "square" ? "🟦" : shape.name === "rectangle" ? "▰" : "⭐",
    };
  }

  if (Math.random() < 0.5) {
    const prices = [100, 200, 300, 500];
    const first = prices[randomInt(0, prices.length - 1)]!;
    const second = prices[randomInt(0, prices.length - 1)]!;
    const total = calculateMoneyTotal([first, second]);
    return {
      prompt: `A fruit costs ${formatMoney(first)} and a toy costs ${formatMoney(second)}. What is the total?`,
      answer: formatMoney(total),
      choices: moneyOptions(total),
    };
  }
  const cost = [100, 200, 300, 500][randomInt(0, 3)]!;
  const paid = cost < 500 ? 500 : 1000;
  const change = calculateMoneyChange(paid, cost);
  return {
    prompt: `You pay ${formatMoney(paid)} for an item costing ${formatMoney(cost)}. What is your change?`,
    answer: formatMoney(change),
    choices: moneyOptions(change),
  };
}

function createQuiz(topic: Topic, length: 5 | 10): QuizQuestion[] {
  return Array.from({ length }, () => makeQuestion(topic));
}

function badgeName(key: string) {
  const names: Record<string, string> = {
    number_explorer_0_10: "Number Explorer",
    counting_champion: "Counting Champion",
    ten_frame_master: "Ten-Frame Master",
    pattern_detective: "Pattern Detective",
    cedi_shopper: "Cedi Shopper",
    maths_star: "Maths Star",
  };
  return names[key] ?? "Maths badge";
}

export default function NumberPractice({ dailyMission = false }: { dailyMission?: boolean }) {
  const activityId = dailyMission ? "daily-mission" : "number-practice";
  const sessionSchema = dailyMission
    ? childActivitySessionSchemas["daily-mission"]
    : childActivitySessionSchemas["number-practice"];
  const session = useChildActivitySession(activityId, sessionSchema);
  const { canSave, save } = session;
  const questionCardRef = useRef<HTMLElement>(null);
  const [topic, setTopic] = useState<Topic>("counting");
  const [length, setLength] = useState<5 | 10>(5);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [answered, setAnswered] = useState(false);
  const [finished, setFinished] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const currentQuestion = questions[index];
  const correctCount = answers.filter(Boolean).length;
  const score = answers.length ? Math.round((correctCount / answers.length) * 100) : 0;
  const stars = score === 100 ? 3 : score >= 80 ? 2 : score >= 60 ? 1 : 0;
  const topicLabel = topics.find((item) => item.key === topic)?.label ?? "Practice";

  useEffect(() => {
    if (questions.length === 0 || !canSave) return;
    const timer = window.setTimeout(() => {
      void save({
        topic,
        length,
        questions,
        index,
        answers,
        selected,
        answered,
        finished,
        feedback,
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [
    answered,
    answers,
    feedback,
    finished,
    index,
    length,
    questions,
    selected,
    canSave,
    save,
    topic,
  ]);

  useAutoSpeak(currentQuestion?.prompt ?? "", {
    enabled: questions.length > 0 && !answered,
    delay: 500,
    once: false,
  });
  useGestures(questionCardRef, {
    onSwipeLeft: () => {
      if (answered) nextQuestion();
    },
    onLongPress: () => {
      if (currentQuestion) speakText(currentQuestion.prompt);
    },
  });

  function startQuiz(nextTopic: Topic = topic, nextLength: 5 | 10 = length) {
    session.allowSaving();
    const quizTopic = dailyMission ? "counting" : nextTopic;
    const quizLength = dailyMission ? 5 : nextLength;
    setTopic(quizTopic);
    setLength(quizLength);
    setQuestions(createQuiz(quizTopic, quizLength));
    setIndex(0);
    setAnswers([]);
    setSelected(null);
    setAnswered(false);
    setFinished(false);
    setFeedback("");
    setSaveMessage("");
  }

  function chooseAnswer(answer: string) {
    if (!currentQuestion || answered) return;
    const isCorrect = answer === currentQuestion.answer;
    const nextAnswers = [...answers, isCorrect];
    setAnswers(nextAnswers);
    setSelected(answer);
    setAnswered(true);
    setFeedback(isCorrect ? "Correct! Great work." : "Good try! Keep going and learn from each question.");
  }

  async function finishQuiz() {
    const activityKey = `number-practice-${topic}` as const;
    setFinished(true);
    setSaving(true);
    void session.complete();
    try {
      const result = await saveNumberProgress(activityKey, score);
      const earned = result.newlyUnlockedBadges.map(badgeName);
      setSaveMessage(earned.length ? `Quiz saved! New badge: ${earned.join(", ")}.` : "Your quiz score has been saved.");
    } catch {
      setSaveMessage("Quiz complete. Your score could not be saved right now.");
    } finally {
      setSaving(false);
    }
  }

  function nextQuestion() {
    if (!answered) return;
    if (index === questions.length - 1) {
      void finishQuiz();
      return;
    }
    setIndex((current) => current + 1);
    setSelected(null);
    setAnswered(false);
    setFeedback("");
  }

  return (
    <>
    <ActivitySessionPrompt
      title={dailyMission ? "Today's 5-Minute Mission" : "Practice & Assessments"}
      loading={session.loading}
      hasSavedSession={session.hasSavedSession}
      busy={session.busy}
      message={session.message}
      onContinue={() => session.continueSession((saved) => {
        setTopic(saved.topic);
        setLength(saved.length);
        setQuestions(saved.questions);
        setIndex(Math.min(saved.index, Math.max(0, saved.questions.length - 1)));
        setAnswers(saved.answers);
        setSelected(saved.selected);
        setAnswered(saved.answered);
        setFinished(saved.finished);
        setFeedback(saved.feedback);
      })}
      onStartFresh={() => {
        setQuestions([]);
        setAnswers([]);
        setIndex(0);
        setSelected(null);
        setAnswered(false);
        setFinished(false);
        void session.startFresh();
      }}
    />
    <main className="mx-auto flex max-w-4xl flex-col gap-5 py-4">
      <ActivitySessionStatus message={session.message} />
      <header className="rounded-3xl bg-gradient-to-br from-blue-500 to-indigo-700 p-6 text-white shadow-lg">
        <p className="text-sm font-bold uppercase tracking-wider text-white/80">123 Numbers World</p>
        <h1 className="mt-1 text-3xl font-extrabold">
          {dailyMission ? "Today's 5-Minute Mission" : "Practice & Assessments"}
        </h1>
        <p className="mt-2 text-white/90">
          {dailyMission
            ? "Answer five quick counting questions to complete today’s mission."
            : "Choose a topic and take a short quiz. Every try helps you learn."}
        </p>
      </header>

      {finished ? (
        <section className="rounded-3xl border border-card-border bg-card p-6 text-center shadow-sm sm:p-8">
          <p className="text-5xl" aria-label={`${stars} stars earned`}>{"⭐".repeat(stars)}{stars === 0 ? "🌱" : ""}</p>
          <h2 className="mt-3 text-2xl font-extrabold text-foreground">
            {score >= 80 ? "Fantastic work!" : "Well done for trying!"}
          </h2>
          <p className="mt-2 text-lg font-bold text-primary">You scored {correctCount} out of {questions.length} ({score}%).</p>
          <p className="mt-1 text-sm text-foreground/65">{stars} {stars === 1 ? "star" : "stars"} earned in {topicLabel}.</p>
          {score < 100 ? <p className="mt-3 text-foreground/75">Try {topicLabel} again to practise the questions you missed.</p> : null}
          {saveMessage ? <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">{saveMessage}</p> : null}
          {saving ? <p role="status" className="mt-3 text-sm text-foreground/65">Saving your score…</p> : null}
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button type="button" disabled={saving} onClick={() => startQuiz()} className="min-h-12 rounded-xl bg-primary px-5 font-bold text-white hover:opacity-90 disabled:opacity-50">
              {dailyMission ? "Try the mission again" : `Retry ${topicLabel}`}
            </button>
            {!dailyMission ? (
              <button type="button" disabled={saving} onClick={() => { setFinished(false); setQuestions([]); void session.complete(); }} className="min-h-12 rounded-xl border border-card-border px-5 font-bold text-foreground hover:bg-foreground/5 disabled:opacity-50">Choose another topic</button>
            ) : null}
          </div>
        </section>
      ) : questions.length === 0 ? (
        dailyMission ? (
          <section className="rounded-3xl border border-card-border bg-card p-6 text-center shadow-sm sm:p-8">
            <h2 className="text-xl font-bold text-foreground">Ready to count?</h2>
            <p className="mt-2 text-foreground/65">Answer five quick counting questions to complete today&apos;s mission.</p>
            <button
              type="button"
              onClick={() => startQuiz("counting", 5)}
              className="mt-5 min-h-12 rounded-xl bg-primary px-5 font-bold text-white hover:opacity-90"
            >
              Start today&apos;s mission
            </button>
          </section>
        ) : (
          <section ref={questionCardRef} className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
            <h2 className="text-xl font-bold text-foreground">Choose your quiz</h2>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {topics.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={topic === item.key}
                  onClick={() => setTopic(item.key)}
                  className={`min-h-12 rounded-xl border-2 px-4 text-left font-semibold ${topic === item.key ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground"}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="font-semibold text-foreground">Quiz length:</span>
              {([5, 10] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-pressed={length === count}
                  onClick={() => setLength(count)}
                  className={`min-h-10 rounded-full px-4 font-bold ${length === count ? "bg-indigo-600 text-white" : "border border-card-border bg-background text-foreground"}`}
                >
                  {count} questions
                </button>
              ))}
            </div>
            <button type="button" onClick={() => startQuiz()} className="mt-5 min-h-12 w-full rounded-xl bg-primary px-5 font-bold text-white hover:opacity-90">
              Start {length}-question quiz
            </button>
          </section>
        )
      ) : currentQuestion ? (
        <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <p className="rounded-full bg-primary/10 px-4 py-2 text-sm font-bold text-primary">{topicLabel}</p>
            <p className="text-sm font-semibold text-foreground/65">Question {index + 1} of {questions.length}</p>
          </div>
          <h2 className="mt-5 text-center text-xl font-bold text-foreground">{currentQuestion.prompt}</h2>
          {currentQuestion.visual ? <p className="mt-4 break-words text-center text-3xl leading-relaxed" aria-label="Count the objects">{currentQuestion.visual}</p> : null}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {currentQuestion.choices.map((choice) => (
              <button
                key={choice}
                type="button"
                aria-pressed={selected === choice}
                disabled={answered}
                onClick={() => chooseAnswer(choice)}
                className={`min-h-14 rounded-xl border-2 px-3 py-2 font-bold transition disabled:cursor-default ${selected === choice ? choice === currentQuestion.answer ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-rose-400 bg-rose-50 text-rose-800" : "border-card-border bg-background text-foreground hover:bg-foreground/5"}`}
              >
                {choice}
              </button>
            ))}
          </div>
          {feedback ? <p role="status" className="mt-4 text-center font-semibold text-foreground">{feedback}</p> : null}
          {answered ? (
            <button type="button" onClick={nextQuestion} className="mt-5 min-h-12 w-full rounded-xl bg-primary px-5 font-bold text-white hover:opacity-90">
              {index === questions.length - 1 ? "See my score" : "Next question"}
            </button>
          ) : null}
        </section>
      ) : null}

      <Link href="/child/123-numbers" className="self-center rounded-full border border-card-border bg-card px-5 py-3 text-sm font-semibold text-primary shadow-sm hover:bg-foreground/5">
        Back to 123 Numbers World
      </Link>
    </main>
    </>
  );
}
