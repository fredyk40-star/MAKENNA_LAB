"use client";

import Link from "next/link";
import { useState } from "react";

import { BeginningSoundGame } from "./beginning-sound-game";
import { BrainPuzzlesGame } from "./brain-puzzles-game";
import { LetterPopGame } from "./letter-pop-game";
import { ListenPickGame } from "./listen-pick-game";
import { MatchGame, type GameLetter } from "./match-game";
import { MemoryMatchGame } from "./memory-match-game";
import { PhonemePopGame } from "./phoneme-pop-game";
import { PictureWordGame, type GameWord } from "./picture-word-game";
import { RhymeBlenderGame } from "./rhyme-blender-game";
import { StickerSceneGame } from "./sticker-scene-game";
import { WordBuilderGame } from "./word-builder-game";

type Props = {
  letters: GameLetter[];
  upperDeck: GameLetter[];
  lowerDeck: GameLetter[];
  words: GameWord[];
};

const GAME_MODES = [
  { id: "beginning-sound", label: "Beginning Sounds", icon: "🅰️" },
  { id: "listen-pick", label: "Listen & Pick", icon: "🎧" },
  { id: "picture-word", label: "Picture ↔ Word", icon: "🖼️" },
  { id: "upper-lower", label: "Upper ↔ Lowercase", icon: "🔤" },
  { id: "phoneme-pop", label: "Phoneme Pop", icon: "🎈" },
  { id: "memory-match", label: "Memory Match", icon: "🧠" },
  { id: "rhyme-blender", label: "Rhyme Blender", icon: "🔡" },
  { id: "brain-puzzles", label: "Brain Puzzles", icon: "🧩" },
  { id: "sticker-scene", label: "Sticker Scene", icon: "🎨" },
  { id: "word-builder", label: "Word Builder", icon: "🧱" },
  { id: "letter-pop", label: "Letter Pop", icon: "🎉" },
] as const;

type GameMode = (typeof GAME_MODES)[number]["id"];

export function GamesHub({ letters, upperDeck, lowerDeck, words }: Props) {
  const [mode, setMode] = useState<GameMode>("beginning-sound");

  return (
    <div className="p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Choose a learning game" className="flex flex-wrap gap-2">
          {GAME_MODES.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => setMode(game.id)}
              aria-pressed={mode === game.id}
              className={`min-h-11 rounded-lg px-4 py-2 text-sm font-semibold shadow transition ${
                mode === game.id
                  ? "bg-primary text-primary-foreground"
                  : "border border-card-border bg-card text-foreground/75 hover:bg-foreground/5"
              }`}
            >
              <span aria-hidden="true">{game.icon} </span>{game.label}
            </button>
          ))}
        </nav>

        <Link href="/child/abc-learning" className="text-sm font-medium text-primary hover:underline">
          Back to portal
        </Link>
      </div>

      {mode === "beginning-sound" && <BeginningSoundGame letters={letters} words={words} />}
      {mode === "listen-pick" && <ListenPickGame words={words} letters={letters} />}
      {mode === "picture-word" && <PictureWordGame words={words} letters={letters} />}
      {mode === "upper-lower" && <MatchGame letters={letters} upperDeck={upperDeck} lowerDeck={lowerDeck} />}
      {mode === "phoneme-pop" && <PhonemePopGame letters={letters} />}
      {mode === "memory-match" && <MemoryMatchGame words={words} />}
      {mode === "rhyme-blender" && <RhymeBlenderGame letters={letters} />}
      {mode === "brain-puzzles" && <BrainPuzzlesGame letters={letters} />}
      {mode === "sticker-scene" && <StickerSceneGame />}
      {mode === "word-builder" && <WordBuilderGame words={words} />}
      {mode === "letter-pop" && <LetterPopGame letters={letters} />}
    </div>
  );
}
