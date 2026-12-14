import type { Metadata } from "next";
import Link from "next/link";

import { Alert } from "@/components/auth/AuthFields";
import { AuthShell } from "@/components/auth/AuthShell";
import { StudentResendVerificationForm } from "@/components/student/StudentResendVerificationForm";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import type { VerifyStudentEmailResult } from "@/lib/student-signup/types";
import { verifyStudentEmail } from "@/services/student-signup";

export const metadata: Metadata = {
  title: "Verify student email",
  description: "Activate your MAKENNA LAB student account.",
};

export const dynamic = "force-dynamic";

export default async function StudentVerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  let result: VerifyStudentEmailResult | null = null;
  let unavailable = false;

  if (token) {
    if (!isSupabaseConfigured()) {
      unavailable = true;
    } else {
      try {
        result = await verifyStudentEmail(token);
      } catch (error) {
        console.error("[student-signup] verification page failed", error);
        unavailable = true;
      }
    }
  }

  return (
    <AuthShell
      eyebrow="Student verification"
      title={result?.ok ? "You are verified!" : "Verify your email"}
      description={
        result?.ok
          ? "Your student account is active. Use the username below with the PIN you chose."
          : "Open the link from your verification email to activate your student account."
      }
      wide
      variant="liquid"
    >
      <div className="space-y-5" aria-live="polite">
        {!token && (
          <Alert tone="info">
            This page needs the link from your verification email. Enter your email below to
            request another one.
          </Alert>
        )}

        {unavailable && (
          <Alert tone="error">
            Verification is temporarily unavailable. Please try again in a moment, or request a
            new link below.
          </Alert>
        )}

        {result?.ok && (
          <>
            <Alert tone="success">
              {result.alreadyVerified
                ? "This email was already verified."
                : "Email verified. Your student account is now active."}
            </Alert>
            <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-5 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600/80">
                Your username
              </p>
              <p className="mt-2 break-all text-2xl font-extrabold text-foreground">
                {result.student.username}
              </p>
              <p className="mt-2 text-sm text-foreground/65">
                Sign in with this username and the PIN you created.
              </p>
            </div>
            <Link
              href="/student/login"
              className="block rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-6 py-3 text-center text-sm font-semibold text-foreground"
            >
              Sign in to my account
            </Link>
          </>
        )}

        {result && !result.ok && (
          <Alert tone="error">
            {result.reason === "expired"
              ? "This verification link has expired. Request a new one below."
              : "This verification link is not valid or has already been used. Request a new one below."}
          </Alert>
        )}

        {(result?.ok !== true) && (
          <StudentResendVerificationForm />
        )}
      </div>
    </AuthShell>
  );
}
