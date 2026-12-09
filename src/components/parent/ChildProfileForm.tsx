"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, UserPlus } from "lucide-react";

import { Alert, CheckboxField, Field, SubmitButton, TextInput } from "@/components/auth/AuthFields";
import { ParentCard } from "@/components/parent/ParentCard";
import { AdaptiveSelect } from "@/components/developer/SearchableSelect";
import { RobotMascot } from "@/components/shared/illustrations/RobotMascot";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { isKgPlacement } from "@/lib/kg/curriculum";
import { ageGroupForAge, calculateAgeYears } from "@/lib/parent/age";
import { avatarLook } from "@/lib/parent/format";
import type { ChildDto } from "@/lib/parent/dto";
import { LANGUAGE_OPTIONS } from "@/lib/learning/language";
import { AVATAR_IDS, LEARNING_INTERESTS } from "@/lib/validation/parent";

type Fields = Record<string, string>;

export type SchoolClassOption = { id: string; name: string; levelName: string | null };

export function ChildProfileForm({
  child,
  classes = [],
  minAge = 5,
  maxAge = 15,
}: {
  child?: ChildDto;
  classes?: SchoolClassOption[];
  minAge?: number;
  maxAge?: number;
}) {
  const router = useRouter();
  const { post, patch, ready } = useAuthFetch();
  const editing = Boolean(child);

  const [firstName, setFirstName] = useState(child?.firstName ?? "");
  const [lastName, setLastName] = useState(child?.lastName ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(child?.dateOfBirth ?? "");
  const [schoolClass, setSchoolClass] = useState(child?.schoolClass ?? "");
  const [classId, setClassId] = useState(child?.classId ?? "");
  const [language, setLanguage] = useState(child?.language ?? "en");
  const [interests, setInterests] = useState<string[]>(child?.learningInterests ?? []);
  const [avatarId, setAvatarId] = useState(child?.avatarId ?? "emerald");
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [fields, setFields] = useState<Fields>({});

  const birthDateChanged = editing && child?.dateOfBirth !== dateOfBirth;
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const age = dateOfBirth && dateOfBirth <= todayIso ? calculateAgeYears(dateOfBirth) : null;
  const ageGroup = age !== null ? ageGroupForAge(age) : null;
  const kgPlacement = isKgPlacement(classId, schoolClass);
  const outsidePolicy =
    age !== null && !kgPlacement && (age < minAge || age > maxAge);

  function toggleInterest(value: string) {
    setInterests((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : current.length < 5
          ? [...current, value]
          : current,
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setFields({});

    const payload: Record<string, unknown> = {
      firstName,
      lastName: lastName || undefined,
      dateOfBirth,
      schoolClass,
      classId: classId || undefined,
      language,
      learningInterests: interests,
      avatarId,
    };
    if (!editing) {
      if (username) payload.username = username;
      payload.pin = pin;
      payload.confirmPin = confirmPin;
      payload.consent = consent;
    } else if (pin || confirmPin) {
      payload.pin = pin;
      payload.confirmPin = confirmPin;
    }

    try {
      const result = editing
        ? await patch(`/api/parent/children/${child!.id}`, payload)
        : await post("/api/parent/children", payload);

      if (!result.ok) {
        setFields((result.error?.fields as Fields) ?? {});
        setMessage({ tone: "error", text: result.error?.message ?? "Could not save the profile." });
        return;
      }

      if (editing) {
        setMessage({ tone: "success", text: `${firstName}'s profile has been updated.` });
        router.refresh();
      } else {
        const created = result.child as ChildDto | undefined;
        router.push(created?.id ? `/parent/children/${created.id}` : "/parent/children");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
      <ParentCard
        title={editing ? "Edit child profile" : "New child profile"}
        description={editing ? "Update learning details and keep access settings up to date." : "Tell us about your child so MAKENNA LAB can tailor the experience."}
        icon={UserPlus}
        tone="emerald"
      >
        {message && <div className="mb-5"><Alert tone={message.tone}>{message.text}</Alert></div>}

        <form onSubmit={handleSubmit} className="space-y-6" suppressHydrationWarning>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" htmlFor="child-first" error={fields.firstName}>
              <TextInput id="child-first" value={firstName} onChange={(event) => setFirstName(event.target.value)} autoComplete="off" required />
            </Field>
            <Field label="Last name (optional)" htmlFor="child-last" error={fields.lastName}>
              <TextInput id="child-last" value={lastName} onChange={(event) => setLastName(event.target.value)} autoComplete="off" />
            </Field>
            <Field label="Date of birth" htmlFor="child-dob" error={fields.dateOfBirth} hint="Age is calculated automatically.">
              <TextInput id="child-dob" type="date" max={todayIso} value={dateOfBirth} onChange={(event) => setDateOfBirth(event.target.value)} required />
            </Field>
            <Field label="School class" htmlFor="child-class" error={fields.schoolClass} hint="For example: Basic 4 or Grade 6.">
              <TextInput id="child-class" value={schoolClass} onChange={(event) => setSchoolClass(event.target.value)} placeholder="Basic 4" required />
            </Field>
            {classes.length > 0 && (
              <Field label="Match a class for the teacher portal" htmlFor="child-class-link" hint="Optional. Only a teacher linked to this class can see class-level progress.">
                <AdaptiveSelect
                  id="child-class-link"
                  label="Match a class for the teacher portal"
                  value={classId}
                  onChange={(next) => {
                    setClassId(next);
                    const match = classes.find((option) => option.id === next);
                    if (match) setSchoolClass(match.name);
                  }}
                  options={classes.map((option) => ({
                    id: option.id,
                    label: `${option.name}${option.levelName ? ` · ${option.levelName}` : ""}`,
                  }))}
                  placeholder="Not linked"
                  className="w-full rounded-xl border border-foreground/15 bg-foreground/5 px-4 py-3 text-sm text-foreground outline-none focus:border-emerald-400/60"
                />
              </Field>
            )}
            <Field label="Learning language" htmlFor="child-language" hint="Used for translated lesson copy where available. Read-aloud uses the device voice.">
              <select
                id="child-language"
                value={language}
                onChange={(event) => setLanguage(event.target.value)}
                className="w-full rounded-xl border border-foreground/15 bg-foreground/5 px-4 py-3 text-sm text-foreground outline-none focus:border-emerald-400/60"
              >
                {LANGUAGE_OPTIONS.map((option) => (
                  <option key={option.code} value={option.code}>{option.label}</option>
                ))}
              </select>
            </Field>
          </div>

          {age !== null && (
            <div className={`rounded-xl border p-4 ${!outsidePolicy ? "border-emerald-400/25 bg-emerald-400/10" : "border-rose-400/25 bg-rose-400/10"}`}>
              <p className="text-sm font-semibold text-foreground">
                Age {age} · {outsidePolicy ? "Unsupported age group" : (ageGroup?.name ?? "Learner")}
              </p>
              <p className="mt-1 text-xs text-foreground/55">
                {!outsidePolicy
                  ? ageGroup?.description
                  : `MAKENNA LAB currently supports ages ${minAge}–${maxAge}. Only an authorised administrator may change this policy.`}
              </p>
              {outsidePolicy && <p className="mt-1 text-xs text-rose-600">This profile cannot be saved with the current policy.</p>}
              {!outsidePolicy && kgPlacement && age !== null && age < minAge && (
                <p className="mt-1 text-xs text-emerald-600">KG1 learners aged 4 are supported when linked to a KG class.</p>
              )}
            </div>
          )}

          <div>
            <p className="mb-3 text-sm font-medium text-foreground/80">Learning interests <span className="text-foreground/40">(choose 1–5)</span></p>
            <div className="flex flex-wrap gap-2">
              {LEARNING_INTERESTS.map((interest) => {
                const selected = interests.includes(interest);
                return (
                  <button
                    key={interest}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleInterest(interest)}
                    className={`rounded-full border px-4 py-2 text-xs font-medium capitalize transition ${selected ? "border-emerald-400/50 bg-emerald-400/20 text-emerald-600" : "border-foreground/15 bg-foreground/5 text-foreground/60 hover:text-foreground"}`}
                  >
                    {interest.replace(/-/g, " ")}
                  </button>
                );
              })}
            </div>
            {fields.learningInterests && <p className="mt-2 text-xs text-rose-600">{fields.learningInterests}</p>}
          </div>

          <div>
            <p className="mb-3 text-sm font-medium text-foreground/80">Choose an avatar</p>
            <div className="flex flex-wrap gap-3">
              {AVATAR_IDS.map((id) => {
                const look = avatarLook(id);
                const selected = avatarId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={`${id} avatar`}
                    aria-pressed={selected}
                    onClick={() => setAvatarId(id)}
                    className={`flex size-14 items-center justify-center rounded-2xl bg-linear-to-br ${look.gradient} text-2xl ring-2 transition ${selected ? `${look.ring} scale-105` : "ring-transparent opacity-70 hover:opacity-100"}`}
                  >
                    {look.emoji}
                  </button>
                );
              })}
            </div>
            {fields.avatarId && <p className="mt-2 text-xs text-rose-600">{fields.avatarId}</p>}
          </div>

          {!editing && (
            <Field label="Preferred username (optional)" htmlFor="child-username" error={fields.username} hint="We generate a unique username if you leave this blank.">
              <TextInput id="child-username" value={username} onChange={(event) => setUsername(event.target.value.toLowerCase())} placeholder="e.g. kwame-explorer" autoComplete="off" />
            </Field>
          )}

          <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
            <p className="text-sm font-semibold text-foreground">{editing ? "Update child PIN" : "Create child login PIN"}</p>
            <p className="mt-1 text-xs text-foreground/55">
              {editing
                ? "Leave blank to keep the current PIN. A new PIN is required whenever you change the birth date."
                : "Use 4–6 digits. Never use the child's birth date or an obvious sequence."}
            </p>
            {birthDateChanged && (
              <div className="mt-3"><Alert tone="info">You changed the birth date, so a new PIN is required.</Alert></div>
            )}
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label={editing ? "New PIN (optional)" : "PIN"} htmlFor="child-pin" error={fields.pin}>
                <TextInput id="child-pin" type="password" inputMode="numeric" pattern="\d{4,6}" maxLength={6} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))} autoComplete="new-password" required={!editing || birthDateChanged} />
              </Field>
              <Field label="Confirm PIN" htmlFor="child-confirm-pin" error={fields.confirmPin}>
                <TextInput id="child-confirm-pin" type="password" inputMode="numeric" pattern="\d{4,6}" maxLength={6} value={confirmPin} onChange={(event) => setConfirmPin(event.target.value.replace(/\D/g, ""))} autoComplete="new-password" required={!editing || birthDateChanged} />
              </Field>
            </div>
          </div>

          {!editing && (
            <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-4">
              <CheckboxField
                id="child-consent"
                checked={consent}
                onChange={setConsent}
              >
                <span className="font-medium">I give consent for this child profile.</span>
                <span className="mt-1 block text-xs text-foreground/55">
                  I accept storage of learning progress, learning notifications, and — only if I enable
                  it later — sending this child&apos;s questions to the AI tutor provider. I can withdraw
                  consent or request deletion at any time from the child controls. See our{" "}
                  <Link href="/privacy" className="underline">Privacy Policy</Link>.
                </span>
                {fields.consent && <span className="mt-1 block text-xs text-rose-600">{fields.consent}</span>}
              </CheckboxField>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <div className="w-full sm:w-auto sm:min-w-56">
              <SubmitButton busy={busy} disabled={!ready || (!editing && !consent)}>{editing ? "Save changes" : "Create child profile"}</SubmitButton>
            </div>
            <Link href="/parent/children" className="text-sm font-medium text-foreground/60 transition hover:text-foreground">
              Cancel
            </Link>
          </div>
        </form>
      </ParentCard>

      <aside className="rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-5">
        <RobotMascot className="mx-auto w-full max-w-52" />
        <div className="mt-4 flex items-center gap-2 text-emerald-600">
          <Sparkles className="size-4" aria-hidden />
          <p className="text-sm font-semibold">A safe space to grow</p>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-foreground/55">
          Profiles, PINs and learning permissions always stay under parent control. Children only see the learning areas you enable.
        </p>
        <p className="mt-4 rounded-xl border border-foreground/10 bg-foreground/5 px-3 py-2 text-xs text-foreground/60">
          {interests.length} learning interest{interests.length === 1 ? "" : "s"} selected
        </p>
      </aside>
    </div>
  );
}
