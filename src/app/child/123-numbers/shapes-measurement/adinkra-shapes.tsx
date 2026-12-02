"use client";

import { useState } from "react";

import { SpeakButton, speakText } from "@/components/child/SpeakButton";
import { StaggeredGrid } from "@/components/ui/StaggeredGrid";
import { useToast } from "@/components/ui/ToastProvider";
import { saveNumberProgress } from "@/lib/child-numbers";

type AdinkraId = "gye-nyame" | "sankofa" | "dwennimmen" | "funtunfunefu" | "nkyinkyim" | "adinkrahene";

type Adinkra = {
  id: AdinkraId;
  name: string;
  twi: string;
  meaning: string;
  geometry: string;
  fact: string;
};

const ADINKRA: Adinkra[] = [
  {
    id: "gye-nyame",
    name: "Gye Nyame",
    twi: "Jeh Nyah-meh",
    meaning: "Except God",
    geometry: "Circle",
    fact: "Gye Nyame is a very common Adinkra symbol in Ghana. Its curving lines show that God is everywhere.",
  },
  {
    id: "sankofa",
    name: "Sankofa",
    twi: "San-koh-fah",
    meaning: "Go back and get it",
    geometry: "Heart",
    fact: "Sankofa means we can learn from the past. The heart shape reminds us to value what we have learned.",
  },
  {
    id: "dwennimmen",
    name: "Dwennimmen",
    twi: "Dwen-nim-men",
    meaning: "Ram's horns",
    geometry: "Spiral",
    fact: "Dwennimmen means strength with humility. The spiral lines curl around like a ram's horns.",
  },
  {
    id: "funtunfunefu",
    name: "Funtunfunefu",
    twi: "Fun-tun-fun-neh-fu",
    meaning: "Siamese crocodiles",
    geometry: "Interlocking shapes",
    fact: "Two crocodiles share one stomach. The interlocking shapes teach us to share and work together.",
  },
  {
    id: "nkyinkyim",
    name: "Nkyinkyim",
    twi: "N-chin-chim",
    meaning: "Twisting",
    geometry: "Zigzag",
    fact: "Nkyinkyim means changing your way of doing things. Its zigzag line bends again and again.",
  },
  {
    id: "adinkrahene",
    name: "Adinkrahene",
    twi: "Ah-din-krah-heh-neh",
    meaning: "Chief of Adinkra symbols",
    geometry: "Concentric circles",
    fact: "Adinkrahene is made of circles inside circles. It stands for leadership and greatness.",
  },
];

const GEOMETRY_OPTIONS = ["Circle", "Heart", "Spiral", "Interlocking shapes", "Zigzag", "Concentric circles"] as const;

const KENTE_COLORS: Record<string, string> = {
  Gold: "#eab308",
  Green: "#15803d",
  Red: "#b91c1c",
  Yellow: "#facc15",
  Black: "#1f2937",
  Blue: "#1d4ed8",
};

const KENTE_PATTERNS = [
  { sequence: ["Gold", "Green", "Gold", "Green", "Gold"], answer: "Green", rule: "Two colours taking turns: ABAB." },
  { sequence: ["Red", "Yellow", "Black", "Red", "Yellow"], answer: "Black", rule: "Three colours taking turns: ABCABC." },
  { sequence: ["Gold", "Gold", "Green", "Gold", "Gold"], answer: "Green", rule: "Two gold, one green, two gold." },
  { sequence: ["Blue", "Yellow", "Blue", "Yellow", "Blue"], answer: "Yellow", rule: "Two colours taking turns: ABAB." },
  { sequence: ["Green", "Red", "Yellow", "Green", "Red"], answer: "Yellow", rule: "Three colours taking turns: ABCABC." },
];

function AdinkraArt({ id }: { id: AdinkraId }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="h-24 w-24">
      <g fill="none" stroke="#0f172a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        {id === "gye-nyame" ? (
          <>
            <circle cx="50" cy="50" r="30" />
            <path d="M50 20c14 0 24 12 24 30s-10 30-24 30-24-12-24-30 10-30 24-30" />
            <circle cx="50" cy="50" r="7" fill="#0f172a" stroke="none" />
          </>
        ) : null}
        {id === "sankofa" ? (
          <>
            <path d="M50 82 26 58a16 16 0 0 1 22-23l2 2 2-2a16 16 0 0 1 22 23L50 82Z" fill="#fecaca" />
            <path d="M62 30c8-8 18-6 18-6s2 10-6 18" />
          </>
        ) : null}
        {id === "dwennimmen" ? (
          <>
            <path d="M50 50c0-10 8-18 18-18s18 8 18 18-8 18-18 18-18-8-18-18" />
            <path d="M50 50c0 14-11 25-25 25S0 64 0 50s11-25 25-25 25 11 25 25" transform="translate(10 10) scale(0.8)" />
            <circle cx="50" cy="50" r="5" fill="#0f172a" stroke="none" />
          </>
        ) : null}
        {id === "funtunfunefu" ? (
          <>
            <ellipse cx="35" cy="50" rx="26" ry="16" />
            <ellipse cx="65" cy="50" rx="26" ry="16" />
            <circle cx="50" cy="50" r="8" fill="#bbf7d0" />
          </>
        ) : null}
        {id === "nkyinkyim" ? (
          <>
            <polyline points="18,78 34,28 50,78 66,28 82,78" />
            <circle cx="18" cy="78" r="5" fill="#0f172a" stroke="none" />
            <circle cx="82" cy="78" r="5" fill="#0f172a" stroke="none" />
          </>
        ) : null}
        {id === "adinkrahene" ? (
          <>
            <circle cx="50" cy="50" r="36" />
            <circle cx="50" cy="50" r="24" />
            <circle cx="50" cy="50" r="12" fill="#0f172a" stroke="none" />
          </>
        ) : null}
      </g>
    </svg>
  );
}

function AdinkraMatch({ onComplete }: { onComplete: (message: string) => void }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const symbol = ADINKRA[index]!;

  function optionsFor(item: Adinkra) {
    const pool = GEOMETRY_OPTIONS.filter((option) => option !== item.geometry);
    const start = ADINKRA.indexOf(item) % pool.length;
    return [item.geometry, pool[start]!, pool[(start + 1) % pool.length]!, pool[(start + 2) % pool.length]!];
  }

  function choose(value: string) {
    if (picked !== null) return;
    setPicked(value);
    if (value === symbol.geometry) {
      const message = `Correct! ${symbol.name} uses ${symbol.geometry.toLowerCase()} shapes. It means "${symbol.meaning}".`;
      setFeedback(message);
      speakText(message);
      onComplete(`${symbol.name}: matched a ${symbol.geometry.toLowerCase()}.`);
      return;
    }
    setFeedback(`Look again at the lines of ${symbol.name}. Which shape do they follow?`);
    speakText("Look again at the lines. Which shape do they follow?");
    setPicked(null);
  }

  const choices = optionsFor(symbol);

  return (
    <div>
      <div className="mt-4 flex flex-col items-center rounded-2xl border border-card-border bg-background p-4">
        <AdinkraArt id={symbol.id} />
        <p className="mt-2 text-xl font-extrabold text-foreground">{symbol.name}</p>
        <p className="text-sm font-semibold text-foreground/70">Means: {symbol.meaning}</p>
        {picked === symbol.geometry ? (
          <SpeakButton text={`${symbol.twi}. ${symbol.name}. ${symbol.fact}`} label="Hear the name and meaning" />
        ) : null}
      </div>

      <h3 className="mt-4 text-lg font-bold text-foreground">Which geometric shape is inside this symbol?</h3>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {choices.map((choice) => (
          <button
            key={choice}
            type="button"
            onClick={() => choose(choice)}
            className={`min-h-14 rounded-xl border-2 px-2 text-sm font-bold ${
              picked === choice ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground hover:bg-foreground/5"
            }`}
          >
            {choice}
          </button>
        ))}
      </div>

      {feedback ? (
        <div role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-center text-sm font-semibold text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
          <p>{feedback}</p>
          {picked === symbol.geometry ? <p className="mt-1 font-normal">{symbol.fact}</p> : null}
        </div>
      ) : null}

      <div className="mt-4 flex justify-center">
        <button
          type="button"
          onClick={() => {
            setIndex((current) => (current + 1) % ADINKRA.length);
            setPicked(null);
            setFeedback("");
            speakText(`Here is another Adinkra symbol. ${ADINKRA[(index + 1) % ADINKRA.length]!.name}.`);
          }}
          className="min-h-11 rounded-xl bg-primary px-5 font-bold text-white hover:opacity-90"
        >
          Next symbol →
        </button>
      </div>
    </div>
  );
}

function KentePatterns({ onComplete }: { onComplete: (message: string) => void }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const pattern = KENTE_PATTERNS[index]!;
  const unused = Object.keys(KENTE_COLORS).filter((color) => color !== pattern.answer);
  const choices = [pattern.answer, unused[index % unused.length]!, unused[(index + 2) % unused.length]!];

  function choose(color: string) {
    if (picked !== null) return;
    setPicked(color);
    if (color === pattern.answer) {
      const message = `Correct! ${pattern.rule} The next colour is ${color.toLowerCase()}.`;
      setFeedback(message);
      speakText(message);
      onComplete(`Kente patterns: completed a ${color} pattern.`);
      return;
    }
    setFeedback(`Look at the colours repeating. ${pattern.rule} Try again.`);
    speakText("Look at the colours repeating. Try again.");
    setPicked(null);
  }

  return (
    <div>
      <h3 className="mt-4 text-lg font-bold text-foreground">Finish the kente pattern</h3>
      <p className="mt-1 text-sm text-foreground/70">Kente weavers in Bonwire repeat colours in patterns. Which colour comes next?</p>

      <div className="mt-4 flex flex-wrap justify-center gap-2 rounded-2xl border border-card-border bg-background p-4" role="img" aria-label={`Kente pattern: ${pattern.sequence.join(", ")}, then a missing colour`}>
        {pattern.sequence.map((color, position) => (
          <div key={`${color}-${position}`} className="flex w-14 flex-col items-center">
            <div className="h-16 w-14 rounded-md border-2 border-black/20" style={{ backgroundColor: KENTE_COLORS[color] }} />
            <span className="mt-1 text-xs font-semibold text-foreground/70">{color}</span>
          </div>
        ))}
        <div className="flex w-14 flex-col items-center">
          <div className="flex h-16 w-14 items-center justify-center rounded-md border-2 border-dashed border-foreground/40 bg-card text-2xl font-extrabold text-foreground/60">?</div>
          <span className="mt-1 text-xs font-semibold text-foreground/70">Next</span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {choices.map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => choose(color)}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border-2 font-bold ${
              picked === color ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground hover:bg-foreground/5"
            }`}
          >
            <span aria-hidden="true" className="h-4 w-8 rounded border border-black/20" style={{ backgroundColor: KENTE_COLORS[color] }} />
            {color}
          </button>
        ))}
      </div>

      {feedback ? (
        <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-center text-sm font-semibold text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
          {feedback}
        </p>
      ) : null}

      <div className="mt-4 flex justify-center">
        <button
          type="button"
          onClick={() => {
            setIndex((current) => (current + 1) % KENTE_PATTERNS.length);
            setPicked(null);
            setFeedback("");
            speakText("Here is another kente pattern. Which colour comes next?");
          }}
          className="min-h-11 rounded-xl bg-primary px-5 font-bold text-white hover:opacity-90"
        >
          Next pattern →
        </button>
      </div>
    </div>
  );
}

export function AdinkraShapes() {
  const toast = useToast();
  const [tab, setTab] = useState<"adinkra" | "kente">("adinkra");

  function report(message: string) {
    toast.celebrate(message);
    void saveNumberProgress("shapes-measurement", 100).catch(() => {});
  }

  return (
    <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">Shapes in Ghanaian culture</h2>
          <p className="mt-1 text-sm text-foreground/70">Find geometry in Adinkra symbols and kente cloth patterns.</p>
        </div>
        <SpeakButton
          text="Adinkra symbols and kente cloth are full of shapes and patterns. Let us find the shapes together."
          label="Hear about this activity"
        />
      </div>

      <nav className="mt-4 flex flex-wrap gap-2" aria-label="Choose a cultural shape activity">
        {([
          ["adinkra", "Adinkra symbols"],
          ["kente", "Kente patterns"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
            className={`min-h-11 rounded-full px-4 text-sm font-bold ${
              tab === key ? "bg-primary text-white" : "border border-card-border bg-background text-foreground hover:bg-foreground/5"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "adinkra" ? (
        <>
          <AdinkraMatch onComplete={report} />
          <StaggeredGrid columns={3} gap="sm" className="mt-6">
            {ADINKRA.map((symbol) => (
              <div key={symbol.id} className="rounded-2xl border border-card-border bg-background p-3 text-center">
                <AdinkraArt id={symbol.id} />
                <p className="text-sm font-bold text-foreground">{symbol.name}</p>
                <p className="text-xs text-foreground/60">{symbol.geometry}</p>
              </div>
            ))}
          </StaggeredGrid>
        </>
      ) : (
        <KentePatterns onComplete={report} />
      )}
    </section>
  );
}
