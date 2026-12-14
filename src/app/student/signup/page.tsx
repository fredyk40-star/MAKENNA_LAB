import type { Metadata } from "next";

import { Alert } from "@/components/auth/AuthFields";
import { AuthShell } from "@/components/auth/AuthShell";
import { PwaSplash } from "@/components/pwa/PwaSplash";
import { StudentSignupForm } from "@/components/student/StudentSignupForm";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { getSignupClassOptions, getTeacherClassOptions } from "@/services/student-signup-options";
import { resolveReferralCode } from "@/services/student-referrals";

export const metadata: Metadata = {
  title: "Create student account",
  description: "Create your own MAKENNA LAB student account with a username and PIN.",
};

export const dynamic = "force-dynamic";

export default async function StudentSignupPage({
  searchParams,
}: {
  searchParams: Promise<{ pwa?: string; ref?: string }>;
}) {
  const { pwa, ref } = await searchParams;
  const rawReferralCode = typeof ref === "string" ? ref.trim().slice(0, 24) : "";

  // Only promise credit for a code that actually exists. A stale or mistyped
  // link should not show the "you were invited" banner and then silently fail.
  let referralCode = "";
  if (rawReferralCode) {
    try {
      referralCode = (await resolveReferralCode(rawReferralCode))?.code ?? "";
    } catch {
      referralCode = "";
    }
  }

  const [classes, teacherClasses] = await Promise.all([
    getSignupClassOptions(),
    getTeacherClassOptions(),
  ]);

  return (
    <PwaSplash enabled={pwa === "1"}>
      <AuthShell
        eyebrow="Student signup"
        title="Create your own learning account"
        description="No parent account needed. Choose your class, interests and avatar, then set a 4-6 digit PIN. We generate your username and email you a verification link."
        wide
        variant="liquid"
      >
        {!isSupabaseConfigured() && (
          <div className="mb-5">
            <Alert tone="error">
              Student signup is not connected yet. Add SUPABASE_URL and
              SUPABASE_SERVICE_ROLE_KEY to the server environment, then run the setup
              SQL in supabase/migrations.
            </Alert>
          </div>
        )}
        {referralCode && (
          <div className="mb-5">
            <Alert tone="success">
              You were invited by a friend. Create your account and verify your email so your friend gets credit.
            </Alert>
          </div>
        )}
        <StudentSignupForm classes={classes} teacherClasses={teacherClasses} referralCode={referralCode || null} />
      </AuthShell>
    </PwaSplash>
  );
}
