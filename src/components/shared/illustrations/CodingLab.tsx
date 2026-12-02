import { useId } from "react";

type CodingLabProps = {
  className?: string;
};

const CODE_LINES = [
  { x: 56, y: 92, w: 122, h: 12, fill: "#34d399" },
  { x: 56, y: 114, w: 88, h: 12, fill: "#22d3ee" },
  { x: 56, y: 136, w: 140, h: 12, fill: "#6366f1" },
  { x: 56, y: 158, w: 72, h: 12, fill: "#6ee7b7" },
  { x: 56, y: 180, w: 108, h: 12, fill: "#22d3ee" },
];

export function CodingLab({ className }: CodingLabProps) {
  const uid = useId();
  const winId = `mkenna-term-${uid}`;

  return (
    <svg
      viewBox="0 0 240 240"
      className={className}
      fill="none"
      role="img"
      aria-label="Code editor illustration"
    >
      <defs>
        <linearGradient id={winId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#312e81" />
          <stop offset="100%" stopColor="#1e1b4b" />
        </linearGradient>
      </defs>

      <rect x="36" y="36" width="168" height="168" rx="20" fill={`url(#${winId})`} stroke="#ffffff" strokeOpacity="0.12" strokeWidth="2" />
      <circle cx="56" cy="56" r="8" fill="#f87171" />
      <circle cx="80" cy="56" r="8" fill="#fbbf24" />
      <circle cx="104" cy="56" r="8" fill="#34d399" />

      {CODE_LINES.map((line) => (
        <rect
          key={`${line.x}-${line.y}`}
          x={line.x}
          y={line.y}
          width={line.w}
          height={line.h}
          rx={6}
          fill={line.fill}
        />
      ))}

      <rect x="186" y="164" width="12" height="16" rx="2" fill="#34d399" />
      <rect x="56" y="202" width="80" height="10" rx="5" fill="#22d3ee" fillOpacity="0.6" />
    </svg>
  );
}
