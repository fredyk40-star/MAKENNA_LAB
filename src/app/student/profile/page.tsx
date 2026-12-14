import type { Metadata } from "next";
import { Bell, CheckCircle2, ShieldCheck, Sparkles, Star, UserRound, XCircle } from "lucide-react";

import { PushNotificationToggle } from "@/components/shared/PushNotificationToggle";
import { AiTutorAccessToggle } from "@/components/student/AiTutorAccessToggle";
import { StudentCard } from "@/components/student/StudentCard";
import { StudentShell } from "@/components/student/StudentShell";
import { avatarLook, formatDate } from "@/lib/parent/format";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentProfile } from "@/services/student";

export const metadata: Metadata = { title: "My profile" };
export const dynamic = "force-dynamic";

export default async function StudentProfilePage() {
  const identity = await requireStudentPageUser();
  const profile = await getStudentProfile(identity.id);
  const look = avatarLook(identity.avatarId);

  const permissions = [
    { label: "Lessons", enabled: identity.permissions.lessonsEnabled },
    { label: "Quizzes", enabled: identity.permissions.quizzesEnabled },
    { label: "Games", enabled: identity.permissions.gamesEnabled },
    { label: "AI Tutor", enabled: identity.permissions.aiTutorEnabled },
  ];

  return (
    <StudentShell
      identity={identity}
      eyebrow="My account"
      title="My profile"
      description="Your learning profile is managed by your parent. These details come from your record."
    >
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <StudentCard title="About me" icon={UserRound} tone="emerald">
          <div className="flex items-center gap-4">
            <span className={`flex size-14 shrink-0 items-center justify-center rounded-3xl bg-linear-to-br text-2xl ring-2 sm:size-16 sm:text-3xl ${look.gradient} ${look.ring}`}>
              {look.emoji}
            </span>
            <div>
              <p className="text-lg font-semibold text-foreground">
                {profile.identity.firstName} {profile.identity.lastName ?? ""}
              </p>
              <p className="text-sm text-foreground/50">@{profile.identity.username}</p>
              <p className="mt-1 text-xs text-foreground/45">
                {profile.identity.ageGroup.name} · Age {profile.identity.ageYears} · {profile.identity.schoolClass}
              </p>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-2.5 text-sm sm:gap-3">
            <div className="rounded-xl border border-foreground/10 bg-surface p-3">
              <dt className="text-xs text-foreground/45">Learning level</dt>
              <dd className="mt-1 font-semibold text-foreground">Level {profile.level.level}</dd>
            </div>
            <div className="rounded-xl border border-foreground/10 bg-surface p-3">
              <dt className="text-xs text-foreground/45">Total XP</dt>
              <dd className="mt-1 font-semibold text-foreground">{profile.level.xpTotal}</dd>
            </div>
            <div className="rounded-xl border border-foreground/10 bg-surface p-3">
              <dt className="text-xs text-foreground/45">Stars</dt>
              <dd className="mt-1 flex items-center gap-1.5 font-semibold text-foreground">
                <Star className="size-4 text-amber-600" aria-hidden /> {profile.level.stars}
              </dd>
            </div>
            <div className="rounded-xl border border-foreground/10 bg-surface p-3">
              <dt className="text-xs text-foreground/45">Parent</dt>
              <dd className="mt-1 truncate font-semibold text-foreground">{profile.parentName ?? "Not available"}</dd>
            </div>
          </dl>
          {profile.identity.learningInterests.length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-foreground/40">Interests</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {profile.identity.learningInterests.map((interest) => (
                  <span key={interest} className="rounded-full border border-foreground/12 bg-foreground/5 px-3 py-1 text-xs text-foreground/65">
                    {interest}
                  </span>
                ))}
              </div>
            </div>
          )}
        </StudentCard>

        <div className="space-y-4 sm:space-y-6">
          <StudentCard title="Parent permissions" description="Your parent controls which learning areas you can use. You can turn the AI tutor on or off below." icon={ShieldCheck} tone="violet">
            <ul className="space-y-2">
              {permissions.map((permission) => (
                <li key={permission.label} className="flex items-center justify-between gap-3 rounded-xl border border-foreground/10 bg-surface px-4 py-3">
                  <span className="text-sm text-foreground/75">{permission.label}</span>
                  {permission.label === "AI Tutor" ? (
                    <AiTutorAccessToggle enabled={permission.enabled} />
                  ) : (
                    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${permission.enabled ? "text-emerald-600" : "text-foreground/40"}`}>
                      {permission.enabled ? <CheckCircle2 className="size-4" aria-hidden /> : <XCircle className="size-4" aria-hidden />}
                      {permission.enabled ? "Enabled" : "Disabled"}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </StudentCard>

          <StudentCard title="Consent and eligibility" description="Access is checked every time you open a page." icon={Sparkles} tone="sky">
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-foreground/50">Parent consent</dt>
                <dd className="font-semibold text-emerald-600">{profile.consent.status}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-foreground/50">Consent version</dt>
                <dd className="font-semibold text-foreground">{profile.consent.version}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-foreground/50">Granted on</dt>
                <dd className="font-semibold text-foreground">{formatDate(profile.consent.grantedAt)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-foreground/50">Supported ages</dt>
                <dd className="font-semibold text-foreground">
                  {profile.identity.eligibility.minAge}–{profile.identity.eligibility.maxAge}
                </dd>
              </div>
            </dl>
          </StudentCard>

          <StudentCard title="Notifications" description="Get alerts for new lessons and quizzes, badges, and daily challenges." icon={Bell} tone="sky">
            <PushNotificationToggle />
          </StudentCard>
        </div>
      </div>
    </StudentShell>
  );
}
