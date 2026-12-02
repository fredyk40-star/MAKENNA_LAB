"use client";

import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";

import { speakText } from "@/components/child/SpeakButton";
import {
  getStickerByIndex,
  queryStickers,
  STICKER_CATEGORIES,
  TOTAL_STICKERS,
  type CatalogSticker,
  type StickerCategory,
} from "@/constants/stickers-catalog";
import { playChildFeedback } from "@/lib/child-feedback";

type PlacedSticker = {
  id: string;
  emoji: string;
  label: string;
  x: number;
  y: number;
  size: number;
};

const SCENES = [
  { id: "savannah", name: "Savannah", emoji: "🦁", bg: "from-amber-200 via-yellow-100 to-emerald-300" },
  { id: "ocean", name: "Ocean", emoji: "🌊", bg: "from-sky-200 via-cyan-200 to-blue-500" },
  { id: "sky", name: "Rainbow Sky", emoji: "🌈", bg: "from-indigo-200 via-sky-200 to-emerald-200" },
  { id: "space", name: "Starry Space", emoji: "🚀", bg: "from-indigo-950 via-emerald-900 to-slate-900" },
  { id: "village", name: "Ghana Garden", emoji: "🌺", bg: "from-emerald-200 via-lime-100 to-amber-200" },
];

const PAGE_SIZE = 18;

export function StickerSceneGame() {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [selectedSticker, setSelectedSticker] = useState<CatalogSticker>(() => getStickerByIndex(0));
  const [placed, setPlaced] = useState<PlacedSticker[]>([]);
  const [size, setSize] = useState(48);
  const [category, setCategory] = useState<StickerCategory>("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [favorites, setFavorites] = useState<CatalogSticker[]>([]);
  const [message, setMessage] = useState(
    `Explore ${TOTAL_STICKERS.toLocaleString()} stickers! Choose one, then tap your scene to place it.`,
  );
  const scene = SCENES[sceneIdx]!;

  const { items: pageStickers, total, totalPages, page: safePage } = useMemo(
    () => queryStickers({ category, search, page, pageSize: PAGE_SIZE }),
    [category, search, page],
  );

  function placeSticker(x: number, y: number) {
    setPlaced((previous) => [
      ...previous,
      {
        id: crypto.randomUUID(),
        emoji: selectedSticker.emoji,
        label: selectedSticker.label,
        x,
        y,
        size,
      },
    ]);
    playChildFeedback("tap");
    speakText(selectedSticker.label);
    setMessage(`${selectedSticker.label} (#${selectedSticker.number}) added to your ${scene.name.toLowerCase()} scene.`);
  }

  function handleCanvasPointer(event: PointerEvent<HTMLDivElement>) {
    if (event.target instanceof Element && event.target.closest("[data-sticker-controls]")) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(92, Math.max(8, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(88, Math.max(12, ((event.clientY - rect.top) / rect.height) * 100));
    placeSticker(x, y);
  }

  function handleCanvasKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    placeSticker(50, 50);
  }

  function resizeSticker(id: string, change: number) {
    setPlaced((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, size: Math.min(80, Math.max(28, item.size + change)) } : item,
      ),
    );
  }

  function selectSticker(sticker: CatalogSticker) {
    setSelectedSticker(sticker);
    playChildFeedback("tap");
    speakText(sticker.label);
    setMessage(`#${sticker.number} ${sticker.label} selected. Tap the scene to place it.`);
  }

  function pickSurpriseSticker() {
    const idx = Math.floor(Math.random() * TOTAL_STICKERS);
    const sticker = getStickerByIndex(idx);
    selectSticker(sticker);
    setPage(Math.floor(idx / PAGE_SIZE) + 1);
    setCategory("All");
    setSearch("");
  }

  function toggleFavorite(sticker: CatalogSticker) {
    setFavorites((prev) =>
      prev.some((f) => f.id === sticker.id)
        ? prev.filter((f) => f.id !== sticker.id)
        : [sticker, ...prev].slice(0, 12),
    );
  }

  const isDarkScene = scene.id === "space";
  const isSelectedFavorite = favorites.some((f) => f.id === selectedSticker.id);

  return (
    <section className="mx-auto max-w-4xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-extrabold text-foreground">
            Sticker Scene Studio · {TOTAL_STICKERS.toLocaleString()} Stickers
          </h2>
          <p role="status" aria-live="polite" className="min-h-5 text-sm font-semibold text-foreground/70">
            {message}
          </p>
        </div>
        <button
          type="button"
          onClick={pickSurpriseSticker}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground shadow transition hover:brightness-110"
        >
          <span aria-hidden="true">🎲</span>
          <span>Surprise Sticker</span>
        </button>
      </div>

      {/* Scene picker */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {SCENES.map((item, index) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSceneIdx(index)}
            aria-pressed={sceneIdx === index}
            className={`min-h-11 rounded-full px-4 text-sm font-bold transition ${
              sceneIdx === index
                ? "bg-primary text-primary-foreground"
                : "border border-card-border bg-card text-foreground hover:bg-foreground/5"
            }`}
          >
            <span aria-hidden="true">{item.emoji} </span>
            {item.name}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setPlaced([]);
            setMessage("Your scene is clear. Start a new picture!");
          }}
          className="ml-auto min-h-11 rounded-xl border border-card-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-foreground/5"
        >
          Clear scene
        </button>
      </div>

      {/* Category & search bar */}
      <div className="mb-3 space-y-2 rounded-2xl border border-card-border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search 10,000 stickers (e.g. Lion, Mango, #500)..."
            aria-label="Search stickers"
            className="min-h-11 flex-1 rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-foreground/50"
          />
          <button
            type="button"
            onClick={() => toggleFavorite(selectedSticker)}
            aria-pressed={isSelectedFavorite}
            className="min-h-11 rounded-xl border border-card-border bg-background px-3 py-2 text-xs font-bold text-foreground hover:bg-foreground/5"
          >
            {isSelectedFavorite ? "★ Saved" : "☆ Save Selected"}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sticker categories">
          {STICKER_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setPage(1);
              }}
              aria-pressed={category === cat}
              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                category === cat
                  ? "bg-primary text-primary-foreground"
                  : "border border-card-border bg-background text-foreground/80 hover:bg-foreground/5"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {favorites.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-card-border pt-2">
            <span className="text-xs font-bold text-foreground/65">★ Favorites:</span>
            {favorites.map((fav) => (
              <button
                key={fav.id}
                type="button"
                onClick={() => selectSticker(fav)}
                className="inline-flex items-center gap-1 rounded-full border border-card-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground hover:border-primary"
              >
                <span aria-hidden="true">{fav.emoji}</span>
                <span>{fav.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Paginated sticker grid */}
        <div className="grid grid-cols-3 gap-2 pt-1 sm:grid-cols-6">
          {pageStickers.map((sticker) => {
            const active = selectedSticker.id === sticker.id;
            return (
              <button
                key={sticker.id}
                type="button"
                onClick={() => selectSticker(sticker)}
                aria-pressed={active}
                className={`flex min-h-20 flex-col items-center justify-center rounded-xl border p-1.5 text-center text-xs font-semibold transition ${
                  active
                    ? "border-primary bg-primary/15 ring-2 ring-primary"
                    : `border-card-border ${sticker.badgeBg} hover:border-primary/50`
                }`}
              >
                <span className="text-2xl" aria-hidden="true">
                  {sticker.emoji}
                </span>
                <span className="mt-1 line-clamp-1 font-bold text-foreground">{sticker.label}</span>
                <span className="text-[10px] text-foreground/55">#{sticker.number}</span>
              </button>
            );
          })}
        </div>

        {/* Pagination controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs font-semibold text-foreground/75">
          <span>
            Showing {total === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, total)} of {total.toLocaleString()} stickers
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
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
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-9 rounded-lg border border-card-border bg-background px-3 py-1 font-bold text-foreground disabled:opacity-40"
            >
              Next ▶
            </button>
          </div>
        </div>
      </div>

      <label className="mb-3 flex flex-wrap items-center gap-3 text-sm font-semibold text-foreground/80">
        Sticker size
        <input
          type="range"
          min="28"
          max="80"
          step="4"
          value={size}
          onChange={(event) => setSize(Number(event.target.value))}
          aria-label="Size of the next sticker"
        />
        <span>{size}px</span>
      </label>

      <div
        onPointerDown={handleCanvasPointer}
        onKeyDown={handleCanvasKey}
        role="region"
        tabIndex={0}
        aria-label={`Scene canvas. Selected sticker: ${selectedSticker.label}. Press Enter to place it in the centre.`}
        className={`relative h-80 w-full cursor-crosshair touch-manipulation select-none overflow-hidden rounded-2xl border border-card-border bg-gradient-to-b ${scene.bg} shadow-md`}
      >
        {placed.length === 0 && (
          <span
            className={`pointer-events-none absolute inset-0 flex items-center justify-center px-4 text-center text-sm font-bold ${
              isDarkScene ? "text-white/85" : "text-slate-800"
            }`}
          >
            Choose a sticker above and tap anywhere on the scene to place it.
          </span>
        )}
        {placed.map((item) => (
          <span
            key={item.id}
            style={{ left: `${item.x}%`, top: `${item.y}%`, fontSize: `${item.size}px` }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 drop-shadow"
          >
            <span aria-label={item.label}>{item.emoji}</span>
            <span
              data-sticker-controls
              className="pointer-events-auto absolute left-1/2 top-full flex -translate-x-1/2 gap-1 rounded-lg bg-white/95 p-1 text-xs text-slate-900 shadow"
            >
              <button
                type="button"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => resizeSticker(item.id, -8)}
                aria-label={`Make ${item.label} smaller`}
                className="rounded px-2 py-1 font-bold hover:bg-slate-200"
              >
                −
              </button>
              <button
                type="button"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => resizeSticker(item.id, 8)}
                aria-label={`Make ${item.label} larger`}
                className="rounded px-2 py-1 font-bold hover:bg-slate-200"
              >
                +
              </button>
              <button
                type="button"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => setPlaced((previous) => previous.filter((placedItem) => placedItem.id !== item.id))}
                aria-label={`Remove ${item.label}`}
                className="rounded px-2 py-1 font-bold text-rose-600 hover:bg-rose-100"
              >
                ×
              </button>
            </span>
          </span>
        ))}
      </div>
      <p className="mt-2 text-xs text-foreground/60">
        Your scene stays private on this device. Tap +, −, or × under any placed sticker to adjust or remove it.
      </p>
    </section>
  );
}
