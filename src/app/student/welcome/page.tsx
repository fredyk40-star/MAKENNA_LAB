import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Navbar } from "@/components/shared/Navbar";
import { SelfSignupLogoutButton } from "@/components/student/SelfSignupLogoutButton";
import { getCurrentSelfSignupStudentId } from "@/lib/auth/self-signup-session";
import { languageLabel } from "@/lib/learning/language";
import { avatarLook } from "@/lib/parent/format";
import { toDisplayDateOfBirth } from "@/lib/student-signup/date";
import { getSelfSignupStudentById } from "@/services/student-signup";

export const metadata: Metadata = {
  title: "My student account",
  description: "Your self-created MAKENNA LAB student account.",
};

export const dynamic = "force-dynamic";

export default async function StudentWelcomePage() {
  const studentId = await getCurrentSelfSignupStudentId();
  if (!studentId) redirect("/student/login?next=/student/welcome");

  const student = await getSelfSignupStudentById(studentId);
  if (!student) redirect("/student/login?error=session");

  const look = avatarLook(student.avatarId);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="mx-auto w-full max-w-3xl px-6 pb-24 pt-32 sm:pt-36">
        <section className="overflow-hidden rounded-3xl border border-ember-panel-border bg-ember-panel p-6 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-10">
          <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
            <div
              className={`flex size-20 shrink-0 items-center justify-center rounded-3xl bg-linear-to-br ${look.gradient} text-4xl ring-2 ${look.ring}`}
              aria-hidden
            >
              {look.emoji}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ember-accent">
                Student account
              </p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
                Welcome, {student.firstName}!
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-foreground/60">
                Your email is verified and your account is active.
              </p>
            </div>
          </div>

          <div className="mt-8 rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-5 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-200/80">
              Your login username
            </p>
            <p className="mt-2 break-all text-2xl font-extrabold">{student.username}</p>
            <p className="mt-2 text-sm text-foreground/65">
              Sign in with this username and the PIN you chose.
            </p>
          </div>

          <dl className="mt-8 grid gap-4 sm:grid-cols-2">
            <Detail label="Email" value={student.email} />
            <Detail label="School class" value={student.schoolClass} />
            <Detail
              label="Date of birth"
              value={`${toDisplayDateOfBirth(student.dateOfBirth)} (age ${student.ageYears})`}
            />
            <Detail label="Learning language" value={languageLabel(student.learningLanguage)} />
            <Detail
              label="Teacher-portal class"
              value={student.teacherClassName ?? "Not linked yet"}
            />
            <Detail
              label="Learning interests"
              value={
                student.learningInterests.length > 0
                  ? student.learningInterests.map((item) => item.replace(/-/g, " ")).join(", ")
                  : "None chosen"
              }
            />
          </dl>

          <div className="mt-8 rounded-2xl border border-foreground/10 bg-black/20 p-5 text-sm leading-relaxed text-foreground/65">
            <p className="font-semibold text-foreground/85">
              {student.learningLinked
                ? "Your learning profile is ready"
                : "Finish linking your learning profile"}
            </p>
            <p className="mt-2">
              {student.learningLinked
                ? "Your account is connected to the lessons, games, XP and teacher-class database. Sign in with your username and PIN to open your dashboard."
                : "Sign in again with your username and PIN to finish connecting your account to lessons and games. If this keeps happening, contact support."}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/student/login?next=/student/dashboard"
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-6 text-sm font-semibold text-foreground"
            >
              Sign in to start learning
            </Link>
            <SelfSignupLogoutButton />
          </div>
        </section>
      </main>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-foreground/10 bg-foreground/5 p-4">
      <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-foreground/45">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm font-medium capitalize text-foreground/85">
        {value}
      </dd>
    </div>
  );
}
