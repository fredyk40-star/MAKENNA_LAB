/** Pure presentation helpers shared by parent-portal client components. */

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export const AVATAR_LOOKS: Record<string, { emoji: string; gradient: string; ring: string }> = {
  emerald: {
    emoji: "🌿",
    gradient: "from-emerald-400 to-teal-500",
    ring: "ring-emerald-300/40",
  },
  indigo: {
    emoji: "🔭",
    gradient: "from-indigo-400 to-blue-500",
    ring: "ring-indigo-300/40",
  },
  amber: {
    emoji: "☀️",
    gradient: "from-amber-300 to-orange-500",
    ring: "ring-amber-300/40",
  },
  rose: {
    emoji: "🦋",
    gradient: "from-rose-400 to-pink-500",
    ring: "ring-rose-300/40",
  },
  cyan: {
    emoji: "💧",
    gradient: "from-cyan-300 to-sky-500",
    ring: "ring-cyan-300/40",
  },
  violet: {
    emoji: "⭐",
    gradient: "from-violet-400 to-fuchsia-500",
    ring: "ring-violet-300/40",
  },
};

export function avatarLook(id: string) {
  return AVATAR_LOOKS[id] ?? AVATAR_LOOKS.emerald;
}
