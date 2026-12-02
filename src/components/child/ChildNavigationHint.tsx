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
    const gestureHint = pageGestureHint(pathname);
    speakText(
      `You are on ${title}. Use the activity cards and buttons to explore. Choose a listen button to hear instructions read aloud. ${gestureHint}`,
    );
    setMessage(`Reading help for ${title}.`);
  }

  const gestureHint = pageGestureHint(pathname);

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
      {gestureHint ? <p className="text-xs text-foreground/65">{gestureHint}</p> : null}
      <p role="status" aria-live="polite" className="text-xs text-foreground/65">{message}</p>
    </div>
  );
}

function pageGestureHint(pathname: string): string {
  if (pathname === "/child/123-numbers/learn") {
    return "Touch tip: swipe left or right to change numbers; double-tap to hear a number; press and hold for counting progress.";
  }
  if (pathname === "/child/123-numbers/count") {
    return "Touch tip: swipe left inside the activity for a new question; press and hold to hear the question.";
  }
  if (pathname === "/child/123-numbers/games") {
    return "Touch tip: swipe the game tabs left or right to switch games; press and hold a bubble to hear its number.";
  }
  if (pathname === "/child/123-numbers/practice") {
    return "Touch tip: press and hold a question to hear it; after answering, swipe left to continue.";
  }
  return "";
}

function pageName(pathname: string): string {
  if (pathname.startsWith("/child/123-numbers")) return "123 Numbers World";
  if (pathname.startsWith("/child/abc-learning")) return "ABC Learning World";
  if (pathname.startsWith("/child/culture")) return "Ghanaian Languages and Culture";
  if (pathname.startsWith("/child/discovery")) return "Discovery World";
  if (pathname.startsWith("/child/customize")) return "Make It Yours";
  return "your learning space";
}
