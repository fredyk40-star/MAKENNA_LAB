"use client";

import { useState } from "react";

import { AuthModeToggle } from "@/components/auth/AuthModeToggle";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";

export function LoginPageContent({ next }: { next?: string }) {
  const [mode, setMode] = useState<"parent" | "child">("parent");

  return (
    <AuthShell
      eyebrow={mode === "parent" ? "Welcome back" : "Child portal"}
      title={mode === "parent" ? "Sign in to MAKENNA LAB" : "Welcome back, learner"}
      description={
        mode === "parent"
          ? "Continue your child's learning journey from where you left off."
          : "Enter your Child ID and PIN to jump back into learning."
      }
      transitionKey={mode}
      variant="liquid"
      headerSlot={<AuthModeToggle />}
    >
      <LoginForm next={next} mode={mode} onModeChange={setMode} />
    </AuthShell>
  );
}
