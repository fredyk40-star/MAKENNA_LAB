import { useId } from "react";

type ReadingBookProps = {
  className?: string;
};

export function ReadingBook({ className }: ReadingBookProps) {
  const uid = useId();
  const bookId = `mkenna-book-${uid}`;

  return (
    <svg
      viewBox="0 0 240 240"
      className={className}
      fill="none"
      role="img"
      aria-label="Open book with floating letters"
    >
      <defs>
        <linearGradient id={bookId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
      </defs>

      <ellipse cx="120" cy="192" rx="86" ry="12" fill="#34d399" fillOpacity="0.15" />

      <path d="M45 92 C75 62 115 62 145 92 C115 122 75 122 45 92 Z" fill={`url(#${bookId})`} />
      <path d="M195 92 C165 62 125 62 95 92 C125 122 165 122 195 92 Z" fill={`url(#${bookId})`} fillOpacity="0.9" />
      <rect x="140" y="58" width="8" height="68" rx="4" fill="#6366f1" />

      {/* text lines on left page */}
      <rect x="62" y="84" width="52" height="8" rx="4" fill="#ffffff" fillOpacity="0.55" />
      <rect x="62" y="100" width="40" height="8" rx="4" fill="#ffffff" fillOpacity="0.4" />
      <rect x="62" y="116" width="46" height="8" rx="4" fill="#ffffff" fillOpacity="0.5" />

      {/* text lines on right page */}
      <rect x="138" y="84" width="46" height="8" rx="4" fill="#ffffff" fillOpacity="0.5" />
      <rect x="138" y="100" width="40" height="8" rx="4" fill="#ffffff" fillOpacity="0.4" />
      <rect x="138" y="116" width="52" height="8" rx="4" fill="#ffffff" fillOpacity="0.55" />

      <circle cx="34" cy="60" r="10" fill="#22d3ee" fillOpacity="0.55" />
      <circle cx="204" cy="150" r="8" fill="#6ee7b7" fillOpacity="0.6" />
      <circle cx="52" cy="150" r="6" fill="#f472b6" fillOpacity="0.55" />
    </svg>
  );
}
