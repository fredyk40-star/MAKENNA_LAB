"use client";

import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";

import { Field, inputClass } from "@/components/auth/AuthFields";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { useToast } from "@/hooks/use-toast";

type FieldErrors = Record<string, string>;

const TOPICS = [
  { value: "general", label: "General enquiry" },
  { value: "office", label: "Makenna office" },
  { value: "developer", label: "Platform / developer support" },
  { value: "partnership", label: "Partnership" },
  { value: "support", label: "Account support" },
];

export function ContactForm() {
  const { post } = useAuthFetch();
  const toast = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [values, setValues] = useState({
    name: "",
    email: "",
    topic: "general",
    message: "",
    website: "",
  });

  function update(key: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setErrors({});

    try {
      const result = await post("/api/contact", values);
      if (!result.ok) {
        const fields = (result.error?.fields ?? {}) as FieldErrors;
        setErrors(fields);
        toast.error(result.error?.message ?? "We couldn't send your message. Please try again.");
        return;
      }
      toast.success("Message sent. The Makenna team will be in touch soon.");
      setValues({ name: "", email: "", topic: "general", message: "", website: "" });
    } catch {
      toast.error("We couldn't reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5" noValidate>
      <div className="grid min-w-0 gap-5 sm:grid-cols-2">
        <Field label="Your name" htmlFor="contact-name" error={errors.name}>
          <input
            id="contact-name"
            name="name"
            className={`${inputClass} min-w-0`}
            value={values.name}
            onChange={(event) => update("name", event.target.value)}
            autoComplete="name"
            maxLength={80}
          />
        </Field>
        <Field label="Email address" htmlFor="contact-email" error={errors.email}>
          <input
            id="contact-email"
            name="email"
            type="email"
            className={`${inputClass} min-w-0`}
            value={values.email}
            onChange={(event) => update("email", event.target.value)}
            autoComplete="email"
            maxLength={255}
          />
        </Field>
      </div>

      <Field label="What is this about?" htmlFor="contact-topic" error={errors.topic}>
        <select
          id="contact-topic"
          name="topic"
          className={`${inputClass} min-w-0`}
          value={values.topic}
          onChange={(event) => update("topic", event.target.value)}
        >
          {TOPICS.map((topic) => (
            <option key={topic.value} value={topic.value}>
              {topic.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Message" htmlFor="contact-message" error={errors.message}>
        <textarea
          id="contact-message"
          name="message"
          className={`${inputClass} min-h-36 min-w-0 resize-y`}
          value={values.message}
          onChange={(event) => update("message", event.target.value)}
          maxLength={4000}
        />
      </Field>

      <div className="absolute -left-[9999px]" aria-hidden>
        <label htmlFor="contact-website">Leave this field empty</label>
        <input
          id="contact-website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={values.website}
          onChange={(event) => update("website", event.target.value)}
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-6 text-sm font-semibold text-foreground shadow-lg shadow-emerald-500/30 transition hover:from-emerald-600 hover:to-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
      >
        <Send className="size-4" aria-hidden />
        {submitting ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
