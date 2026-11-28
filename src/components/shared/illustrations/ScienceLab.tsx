import { useId } from "react";

type ScienceLabProps = {
  className?: string;
};

export function ScienceLab({ className }: ScienceLabProps) {
  const uid = useId();
  const planetId = `mkenna-planet-${uid}`;
  const rocketId = `mkenna-rocket-${uid}`;

  return (
    <svg
      viewBox="0 0 240 240"
      className={className}
      fill="none"
      role="img"
      aria-label="Rocket launching into a purple planet"
    >
      <defs>
        <linearGradient id={planetId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
        <linearGradient id={rocketId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
      </defs>

      <circle cx="120" cy="120" r="100" fill="#8b5cf6" fillOpacity="0.08" />
      <circle cx="120" cy="120" r="74" fill={`url(#${planetId})`} />
      <ellipse
        cx="120"
        cy="120"
        rx="96"
        ry="26"
        stroke="#22d3ee"
        strokeWidth="3"
        strokeOpacity="0.5"
        transform="rotate(-18 120 120)"
      />

      <circle cx="40" cy="42" r="3" fill="#22d3ee" fillOpacity="0.7" />
      <circle cx="202" cy="58" r="2.5" fill="#a78bfa" fillOpacity="0.8" />
      <circle cx="50" cy="176" r="2" fill="#22d3ee" fillOpacity="0.5" />
      <circle cx="196" cy="182" r="2.5" fill="#a78bfa" fillOpacity="0.7" />

      <g>
        <path
          d="M120 34 c10 14 14 30 14 48 v42 c0 10 -8 16 -14 16 c-6 0 -14 -6 -14 -16 v-42 c0 -18 4 -34 14 -48 z"
          fill={`url(#${rocketId})`}
        />
        <path d="M106 92 L90 118 M134 92 L150 118" stroke="#0a1030" strokeWidth="7" strokeLinecap="round" opacity="0.45" />
        <circle cx="120" cy="74" r="9" fill="#22d3ee" />
        <circle cx="120" cy="74" r="15" fill="#22d3ee" fillOpacity="0.25" />
      </g>
    </svg>
  );
}
