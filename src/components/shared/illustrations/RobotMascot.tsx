import { useId } from "react";

type RobotMascotProps = {
  className?: string;
};

export function RobotMascot({ className }: RobotMascotProps) {
  const uid = useId();
  const bodyId = `mkenna-body-${uid}`;
  const visorId = `mkenna-visor-${uid}`;

  return (
    <svg
      viewBox="0 0 240 240"
      className={className}
      fill="none"
      role="img"
      aria-label="Friendly robot mascot"
    >
      <defs>
        <linearGradient id={bodyId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#6366f1" />
        </linearGradient>
        <linearGradient id={visorId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>
      </defs>

      <circle cx="120" cy="120" r="104" fill="#8b5cf6" fillOpacity="0.12" />
      <circle cx="120" cy="120" r="88" fill="#8b5cf6" fillOpacity="0.06" />

      {/* arms */}
      <rect x="62" y="112" width="18" height="62" rx="9" fill={`url(#${bodyId})`} />
      <rect x="160" y="112" width="18" height="62" rx="9" fill={`url(#${bodyId})`} />

      {/* torso */}
      <rect x="72" y="102" width="96" height="84" rx="30" fill={`url(#${bodyId})`} />
      <rect x="104" y="152" width="32" height="36" rx="12" fill={`url(#${visorId})`} fillOpacity="0.85" />

      {/* head */}
      <rect x="86" y="36" width="68" height="64" rx="24" fill={`url(#${bodyId})`} />

      {/* visor */}
      <rect x="98" y="52" width="44" height="30" rx="15" fill={`url(#${visorId})`} />

      {/* eyes */}
      <circle cx="112" cy="67" r="5" fill="#ffffff" />
      <circle cx="128" cy="67" r="5" fill="#ffffff" />

      {/* smile */}
      <path
        d="M106 82 Q120 92 134 82"
        stroke="#ffffff"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />

      {/* antenna */}
      <line x1="120" y1="36" x2="120" y2="20" stroke="#a78bfa" strokeWidth="4" strokeLinecap="round" />
      <circle cx="120" cy="16" r="11" fill="#fbbf24" fillOpacity="0.25" />
      <circle cx="120" cy="16" r="7" fill="#fbbf24" />

      {/* cheeks */}
      <circle cx="88" cy="80" r="5" fill="#f472b6" fillOpacity="0.5" />
      <circle cx="152" cy="80" r="5" fill="#f472b6" fillOpacity="0.5" />
    </svg>
  );
}
