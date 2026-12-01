"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";

import { speakText } from "@/components/child/SpeakButton";

export function ChildNavigationHint() {
  const pathname = usePathname();
  const [message, setMessage] = useState("");

  function speakHint() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setMessage("Spoken help is not available on this device.");
      return;
    }

    const title = document.querySelector("main h1")?.textContent?.trim() || pageName(pathname);
    speakText(`You are on ${title}. Use the activity cards and buttons to explore. Choose a listen button to hear instructions read aloud.`);
    setMessage(`Reading help for ${title}.`);
  }

  return (
    <div className="mx-auto mb-4 flex max-w-3xl flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={speakHint}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-card-border bg-card px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-foreground/5"
      >
        <span aria-hidden="true">🔊</span>
        Hear page help
      </button>
      <p role="status" aria-live="polite" className="text-xs text-foreground/65">{message}</p>
    </div>
  );
}

function pageName(pathname: string): string {
  if (pathname.startsWith("/child/123-numbers")) return "123 Numbers World";
  if (pathname.startsWith("/child/abc-learning")) return "ABC Learning World";
  if (pathname.startsWith("/child/culture")) return "Ghanaian Languages and Culture";
  if (pathname.startsWith("/child/discovery")) return "Discovery World";
  if (pathname.startsWith("/child/customize")) return "Make It Yours";
  return "your learning space";
}
