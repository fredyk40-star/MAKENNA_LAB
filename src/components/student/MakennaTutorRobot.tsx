"use client";

import { useId } from "react";

/** Friendly, camera-free illustration used by the Makenna AI tutor chat. */
export function MakennaTutorRobot({ className }: { className?: string }) {
  const uid = useId();
  const shellId = `makenna-shell-${uid}`;
  const faceId = `makenna-face-${uid}`;

  return (
    <svg
      viewBox="0 0 200 200"
      className={className}
      fill="none"
      role="img"
      aria-label="Makenna AI, a friendly smiling robot with an antenna"
    >
      <defs>
        <linearGradient id={shellId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#6366f1" />
        </linearGradient>
        <linearGradient id={faceId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ecfeff" />
          <stop offset="100%" stopColor="#cffafe" />
        </linearGradient>
      </defs>

      <circle cx="100" cy="100" r="94" fill="#34d399" fillOpacity="0.08" />
      <circle cx="100" cy="100" r="78" fill="#6366f1" fillOpacity="0.06" />

      {/* antenna */}
      <path d="M100 48V27" stroke="#a7f3d0" strokeWidth="6" strokeLinecap="round" />
      <circle cx="100" cy="20" r="11" fill="#fbbf24" fillOpacity="0.25" />
      <circle cx="100" cy="20" r="6.5" fill="#fbbf24" />

      {/* friendly side arms */}
      <rect x="22" y="98" width="18" height="48" rx="9" fill={`url(#${shellId})`} />
      <rect x="160" y="98" width="18" height="48" rx="9" fill={`url(#${shellId})`} />

      {/* rounded head and face */}
      <rect x="34" y="45" width="132" height="110" rx="44" fill={`url(#${shellId})`} />
      <rect x="46" y="57" width="108" height="84" rx="36" fill={`url(#${faceId})`} />

      {/* eyes */}
      <circle cx="76" cy="88" r="10" fill="#0f172a" />
      <circle cx="124" cy="88" r="10" fill="#0f172a" />
      <circle cx="79" cy="85" r="3" fill="#ffffff" />
      <circle cx="127" cy="85" r="3" fill="#ffffff" />

      {/* smile */}
      <path
        d="M80 112Q100 130 120 112"
        stroke="#0f172a"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />

      {/* cheeks */}
      <circle cx="61" cy="108" r="7" fill="#f472b6" fillOpacity="0.45" />
      <circle cx="139" cy="108" r="7" fill="#f472b6" fillOpacity="0.45" />

      {/* small book badge: a learning cue, not a camera or microphone */}
      <rect x="68" y="158" width="64" height="30" rx="12" fill={`url(#${shellId})`} />
      <path d="M100 162V184" stroke="#ffffff" strokeOpacity="0.8" strokeWidth="2" strokeLinecap="round" />
      <path d="M80 168H94M106 168H120M80 176H92M108 176H120" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
