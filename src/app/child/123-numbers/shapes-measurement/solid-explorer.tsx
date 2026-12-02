"use client";

import { useState } from "react";

import { SpeakButton, speakText } from "@/components/child/SpeakButton";
import { StaggeredGrid } from "@/components/ui/StaggeredGrid";
import { useToast } from "@/components/ui/ToastProvider";
import { saveNumberProgress } from "@/lib/child-numbers";

type SolidKind = "cube" | "cylinder" | "cone" | "sphere";
type Movement = "roll" | "stack" | "slide";

type Solid = {
  id: SolidKind;
  name: string;
  emoji: string;
  objects: string[];
  faces: number;
  faceDescription: string;
  edges: number;
  vertices: number;
  movement: Record<Movement, boolean>;
  movementNote: string;
  netNote: string;
};

const SOLIDS: Solid[] = [
  {
    id: "cube",
    name: "Cube",
    emoji: "🎲",
    objects: ["dice", "sugar cube", "box"],
    faces: 6,
    faceDescription: "6 flat square faces",
    edges: 12,
    vertices: 8,
    movement: { roll: false, stack: true, slide: true },
    movementNote: "A cube has flat faces, so it stacks and slides. It cannot roll.",
    netNote: "A cube net is 6 squares joined together. Fold it up and you get a cube.",
  },
  {
    id: "cylinder",
    name: "Cylinder",
    emoji: "🥁",
    objects: ["drum", "tin of milk", "water bottle"],
    faces: 3,
    faceDescription: "2 flat circle faces and 1 curved face",
    edges: 2,
    vertices: 0,
    movement: { roll: true, stack: true, slide: true },
    movementNote: "A cylinder can roll on its curved side. It can also stack on its flat circle.",
    netNote: "A cylinder net is 1 rectangle (the curved side) and 2 circles (the ends).",
  },
  {
    id: "cone",
    name: "Cone",
    emoji: "🎉",
    objects: ["party hat", "ice cream cone", "traffic cone"],
    faces: 2,
    faceDescription: "1 flat circle face and 1 curved face",
    edges: 1,
    vertices: 1,
    movement: { roll: false, stack: false, slide: false },
    movementNote: "A cone can roll in a circle, but it cannot stack or slide straight.",
    netNote: "A cone net is 1 curved sector and 1 circle for the base.",
  },
  {
    id: "sphere",
    name: "Sphere",
    emoji: "⚽",
    objects: ["ball", "orange", "calabash"],
    faces: 1,
    faceDescription: "1 curved face all over",
    edges: 0,
    vertices: 0,
    movement: { roll: true, stack: false, slide: false },
    movementNote: "A sphere rolls easily but cannot stack. It has no flat face to stand on.",
    netNote: "A sphere has no flat net. It is curved all over. Peel an orange to see!",
  },
];

function SolidFigure({ kind, label, spin = 0 }: { kind: SolidKind; label: string; spin?: number }) {
  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label={label}
      className="h-36 w-36"
      style={{ transform: `rotateY(${spin}deg)`, transition: "transform 700ms ease" }}
    >
      {kind === "sphere" ? (
        <>
          <circle cx="60" cy="60" r="43" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="4" />
          <path d="M25 42c23 13 47 23 70 27M42 20c-4 28 8 56 34 79M78 20c4 28-8 56-34 79" fill="none" stroke="#dbeafe" strokeWidth="3" />
        </>
      ) : null}
      {kind === "cube" ? (
        <>
          <path d="M60 14 103 38 60 62 17 38 60 14Z" fill="#bfdbfe" stroke="#1d4ed8" strokeWidth="4" />
          <path d="M17 38v48l43 24V62L17 38Z" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="4" />
          <path d="M103 38v48l-43 24V62l43-24Z" fill="#3b82f6" stroke="#1d4ed8" strokeWidth="4" />
        </>
      ) : null}
      {kind === "cylinder" ? (
        <>
          <path d="M22 30v60c0 12 76 12 76 0V30" fill="#34d399" stroke="#047857" strokeWidth="4" />
          <ellipse cx="60" cy="30" rx="38" ry="13" fill="#ddd6fe" stroke="#047857" strokeWidth="4" />
          <path d="M22 90c0 12 76 12 76 0" fill="none" stroke="#047857" strokeWidth="4" />
        </>
      ) : null}
      {kind === "cone" ? (
        <>
          <path d="M60 14 18 92c-7 14 91 14 84 0L60 14Z" fill="#fb923c" stroke="#c2410c" strokeWidth="4" />
          <ellipse cx="60" cy="92" rx="42" ry="12" fill="#fed7aa" stroke="#c2410c" strokeWidth="4" />
        </>
      ) : null}
    </svg>
  );
}

function NetFigure({ kind, label }: { kind: SolidKind; label: string }) {
  return (
    <svg viewBox="0 0 240 220" role="img" aria-label={label} className="h-40 w-full max-w-xs">
      {kind === "cube" ? (
        <g fill="#bfdbfe" stroke="#1d4ed8" strokeWidth="3">
          <rect x="86" y="20" width="44" height="44" />
          <rect x="86" y="64" width="44" height="44" fill="#93c5fd" />
          <rect x="86" y="108" width="44" height="44" fill="#60a5fa" />
          <rect x="86" y="152" width="44" height="44" fill="#3b82f6" />
          <rect x="42" y="64" width="44" height="44" fill="#93c5fd" />
          <rect x="130" y="64" width="44" height="44" fill="#93c5fd" />
        </g>
      ) : null}
      {kind === "cylinder" ? (
        <g fill="#a7f3d0" stroke="#047857" strokeWidth="3">
          <rect x="62" y="70" width="116" height="80" />
          <circle cx="120" cy="70" r="30" fill="#ddd6fe" />
          <circle cx="120" cy="150" r="30" fill="#ddd6fe" />
        </g>
      ) : null}
      {kind === "cone" ? (
        <g fill="#fed7aa" stroke="#c2410c" strokeWidth="3">
          <path d="M55 175 A 115 115 0 0 1 168 62 L 178 178 Z" />
          <circle cx="185" cy="62" r="28" fill="#fdba74" />
        </g>
      ) : null}
      {kind === "sphere" ? (
        <g>
          <circle cx="120" cy="100" r="60" fill="#dbeafe" stroke="#1d4ed8" strokeWidth="3" />
          <text x="120" y="96" textAnchor="middle" fontSize="14" fill="#1e3a8a" fontWeight="700">No flat net</text>
          <text x="120" y="116" textAnchor="middle" fontSize="11" fill="#1e3a8a">It is curved all over</text>
        </g>
      ) : null}
    </svg>
  );
}

const MOVEMENT_QUESTIONS: { key: Movement; label: string; help: string }[] = [
  { key: "roll", label: "Can it roll?", help: "Rolling means turning over and over." },
  { key: "stack", label: "Can it stack?", help: "Stacking means sitting on top of another shape." },
  { key: "slide", label: "Can it slide?", help: "Sliding means pushing along a flat surface." },
];

export function SolidExplorer() {
  const toast = useToast();
  const [solidIndex, setSolidIndex] = useState(0);
  const [showNet, setShowNet] = useState(false);
  const [spin, setSpin] = useState(0);
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState("");
  const solid = SOLIDS[solidIndex]!;

  function chooseSolid(index: number) {
    const next = SOLIDS[index]!;
    setSolidIndex(index);
    setShowNet(false);
    setSpin(0);
    setAnswers({});
    setFeedback("");
    speakText(`${next.name}. ${next.faceDescription}. ${next.edges} edges and ${next.vertices} corners.`);
  }

  function answerMovement(key: Movement, value: boolean) {
    const correct = solid.movement[key] === value;
    setAnswers((current) => ({ ...current, [key]: value }));
    const question = MOVEMENT_QUESTIONS.find((item) => item.key === key)!;
    const message = correct
      ? `Correct! ${question.label} ${value ? "Yes" : "No"}. ${solid.movementNote}`
      : `Not quite. ${solid.movementNote}`;
    setFeedback(message);
    speakText(message);
    if (correct) {
      toast.success(`${solid.name}: ${question.label} ${value ? "Yes" : "No"}`);
      void saveNumberProgress("shapes-measurement", 100).catch(() => {});
    }
  }

  return (
    <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">3D shape explorer</h2>
          <p className="mt-1 text-sm text-foreground/70">Count faces, edges and corners, unfold the net, and predict how it moves.</p>
        </div>
        <SpeakButton
          text={`${solid.name}. ${solid.faceDescription}. It has ${solid.edges} edges and ${solid.vertices} corners. We see ${solid.name.toLowerCase()}s as ${solid.objects.join(", ")}.`}
          label="Hear about this solid"
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-2" aria-label="Choose a 3D shape">
        {SOLIDS.map((item, index) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === solid.id}
            onClick={() => chooseSolid(index)}
            className={`min-h-11 rounded-full px-4 text-sm font-bold ${
              item.id === solid.id ? "bg-primary text-white" : "border border-card-border bg-background text-foreground hover:bg-foreground/5"
            }`}
          >
            {item.name}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
        <div className="flex flex-col items-center rounded-2xl border border-card-border bg-background p-4">
          <div style={{ perspective: "600px" }}>
            {showNet ? (
              <NetFigure kind={solid.id} label={`${solid.name} net`} />
            ) : (
              <SolidFigure kind={solid.id} label={`${solid.name} 3D shape`} spin={spin} />
            )}
          </div>
          <button
            type="button"
            onClick={() => setSpin((current) => current + 180)}
            className="mt-1 min-h-10 rounded-lg border border-card-border bg-card px-4 text-sm font-bold text-foreground hover:bg-foreground/5"
          >
            🔄 Turn it around
          </button>
          <p className="mt-2 text-center text-sm text-foreground/70">Everyday objects: {solid.objects.join(", ")}</p>
        </div>

        <div className="flex flex-col gap-4">
          <StaggeredGrid columns={3} gap="sm">
            {[
              ["Faces", solid.faces, "flat or curved surfaces"],
              ["Edges", solid.edges, "where two faces meet"],
              ["Corners", solid.vertices, "pointy vertices"],
            ].map(([label, value, hint]) => (
              <div key={String(label)} className="rounded-2xl border border-card-border bg-background p-4 text-center">
                <p className="text-xs font-bold uppercase tracking-wide text-foreground/60">{label}</p>
                <p className="text-3xl font-extrabold text-primary">{value}</p>
                <p className="mt-1 text-xs text-foreground/60">{hint}</p>
              </div>
            ))}
          </StaggeredGrid>

          <p className="rounded-xl bg-sky-50 p-3 text-sm font-semibold text-sky-900 dark:bg-sky-950/30 dark:text-sky-100">
            {solid.faceDescription} · {solid.edges} edges · {solid.vertices} corners
          </p>

          <button
            type="button"
            onClick={() => {
              setShowNet((current) => !current);
              speakText(showNet ? `Here is the ${solid.name.toLowerCase()} again.` : solid.netNote);
            }}
            aria-pressed={showNet}
            className="min-h-11 rounded-xl bg-indigo-600 px-4 font-bold text-white hover:opacity-90"
          >
            {showNet ? "Fold it back into a solid" : "Unfold it into a net"}
          </button>
          <p className="text-sm text-foreground/75">{solid.netNote}</p>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-card-border bg-background p-4">
        <h3 className="text-lg font-bold text-foreground">Will it roll, stack or slide?</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {MOVEMENT_QUESTIONS.map((question) => {
            const answered = answers[question.key];
            return (
              <div key={question.key} className="rounded-xl border border-card-border bg-card p-3">
                <p className="font-bold text-foreground">{question.label}</p>
                <p className="mt-1 min-h-10 text-xs text-foreground/60">{question.help}</p>
                <div className="mt-2 flex gap-2">
                  {[true, false].map((value) => (
                    <button
                      key={String(value)}
                      type="button"
                      aria-pressed={answered === value}
                      onClick={() => answerMovement(question.key, value)}
                      className={`min-h-10 flex-1 rounded-lg border px-2 text-sm font-bold ${
                        answered === value
                          ? "border-primary bg-primary text-white"
                          : "border-card-border bg-background text-foreground hover:bg-foreground/5"
                      }`}
                    >
                      {value ? "Yes" : "No"}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        {feedback ? (
          <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
            {feedback}
          </p>
        ) : null}
      </div>
    </section>
  );
}
