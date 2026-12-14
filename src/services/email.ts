import "server-only";

import nodemailer from "nodemailer";
import { Resend } from "resend";
import { getEmailAppUrl } from "@/lib/auth/email-url";
import { DEVELOPER_NOTIFICATION_SENDER } from "@/lib/notifications/brand";
import type { NotificationAttachment } from "@/lib/notifications/attachments";

/**
 * Transactional email for verification and password recovery.
 *
 * Transport preference:
 *   1. Gmail SMTP with an app password (GMAIL_APP_PASSWORD_API_KEY / GMAIL_APP_PASSWORD)
 *   2. Resend (RESEND_API_KEY), if configured
 *   3. Development preview: log the link, never claim delivery
 *
 * All configuration is read at send time so scripts can switch transports
 * without reloading modules.
 */

type SendResult = {
  delivered: boolean;
  messageId?: string;
  transport: "gmail-smtp" | "resend" | "preview";
};

function senderAddress(from: string): string {
  return from.match(/<([^>]+)>/)?.[1]?.trim() ?? from.trim();
}

async function send(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
  devLink: string;
  replyTo?: string;
}): Promise<SendResult> {
  const from = process.env.EMAIL_FROM;
  const gmailPassword =
    process.env.GMAIL_APP_PASSWORD_API_KEY ?? process.env.GMAIL_APP_PASSWORD;

  // Reserved example.com addresses belong to the test suites. Never send real
  // mail to them, regardless of which process is handling the request.
  if (input.to.toLowerCase().endsWith("@example.com")) {
    console.warn(
      `[MAKENNA LAB email] test recipient — email not delivered. Link: ${input.devLink}`,
    );
    return { delivered: false, transport: "preview" };
  }

  // Explicit preview mode is used by the auth test suites so no real mail is
  // ever sent during automated checks.
  if (process.env.EMAIL_PREVIEW_LINKS === "1") {
    console.warn(
      `[MAKENNA LAB email] preview mode — email not delivered. Link: ${input.devLink}`,
    );
    return { delivered: false, transport: "preview" };
  }

  if (gmailPassword && from) {
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_SMTP_HOST ?? "smtp.gmail.com",
      port: Number(process.env.EMAIL_SMTP_PORT ?? 465),
      secure: true,
      auth: {
        user: process.env.GMAIL_USER ?? senderAddress(from),
        pass: gmailPassword,
      },
    });

    const info = await transporter.sendMail({
      from,
      to: input.to,
      replyTo: input.replyTo,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    return { delivered: true, messageId: info.messageId, transport: "gmail-smtp" };
  }

  if (process.env.RESEND_API_KEY && from) {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { data, error } = await resend.emails.send({
      from,
      to: [input.to],
      replyTo: input.replyTo,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });
    if (error) {
      throw new Error(`Resend email failed: ${error.message}`);
    }
    return { delivered: true, messageId: data?.id, transport: "resend" };
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Email is not configured: set a Gmail app password (GMAIL_APP_PASSWORD_API_KEY) or RESEND_API_KEY, plus EMAIL_FROM.",
    );
  }

  console.warn(
    `[MAKENNA LAB email] no SMTP/Resend credentials — email not delivered. Link: ${input.devLink}`,
  );
  return { delivered: false, transport: "preview" };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function shell(title: string, body: string, cta: string, link: string): string {
  return `
  <div style="background:#050816;padding:32px;font-family:system-ui,sans-serif;color:#f5f2ff;">
    <div style="max-width:560px;margin:auto;border:1px solid rgba(255,255,255,.14);border-radius:24px;padding:32px;background:rgba(255,255,255,.05);">
      <p style="letter-spacing:.18em;font-size:12px;color:#6ee7b7;font-weight:700;">MAKENNA LAB</p>
      <h1 style="font-size:24px;margin:16px 0;">${title}</h1>
      <p style="color:rgba(245,242,255,.75);line-height:1.6;">${body}</p>
      <a href="${link}" style="display:inline-block;margin-top:20px;border-radius:999px;background:linear-gradient(90deg,#10b981,#4f46e5);padding:12px 24px;color:#fff;text-decoration:none;font-weight:600;">${cta}</a>
      <p style="margin-top:24px;font-size:12px;color:rgba(245,242,255,.5);">If you did not request this, you can safely ignore this email.</p>
    </div>
  </div>`;
}

export async function sendVerificationEmail(
  to: string,
  fullName: string,
  token: string,
): Promise<SendResult> {
  const link = `${getEmailAppUrl()}/verify-email?token=${encodeURIComponent(token)}`;
  return send({
    to,
    subject: "Verify your MAKENNA LAB email",
    html: shell(
      "Verify your email",
      `Hi ${escapeHtml(fullName)}, confirm your email address to activate your parent account.`,
      "Verify email",
      link,
    ),
    text: `Verify your MAKENNA LAB email: ${link}`,
    devLink: link,
  });
}

export async function sendStudentVerificationEmail(
  to: string,
  firstName: string,
  token: string,
): Promise<SendResult> {
  const link = `${getEmailAppUrl()}/student/signup/verify?token=${encodeURIComponent(token)}`;
  return send({
    to,
    subject: "Verify your MAKENNA LAB student account",
    html: shell(
      "Verify your email",
      `Hi ${escapeHtml(firstName)}, confirm your email address to activate your student account. After verifying, sign in with the username we generated for you and the PIN you chose.`,
      "Verify my email",
      link,
    ),
    text: `Verify your MAKENNA LAB student account: ${link}`,
    devLink: link,
  });
}

export async function sendPasswordResetEmail(
  to: string,
  fullName: string,
  token: string,
): Promise<SendResult> {
  const link = `${getEmailAppUrl()}/reset-password?token=${encodeURIComponent(token)}`;
  return send({
    to,
    subject: "Reset your MAKENNA LAB password",
    html: shell(
      "Reset your password",
      `Hi ${escapeHtml(fullName)}, use this link to choose a new password. It expires in 1 hour.`,
      "Reset password",
      link,
    ),
    text: `Reset your MAKENNA LAB password: ${link}`,
    devLink: link,
  });
}

/** Delivers a public contact-form message to the configured office mailbox. */
export async function sendContactMessageEmail(input: {
  to: string;
  name: string;
  email: string;
  topic: string;
  message: string;
}): Promise<SendResult> {
  const name = escapeHtml(input.name);
  const email = escapeHtml(input.email);
  const topic = escapeHtml(input.topic);
  const message = escapeHtml(input.message);

  return send({
    to: input.to,
    replyTo: input.email,
    subject: `MAKENNA LAB contact: ${input.topic}`,
    html: shell(
      "New contact message",
      `A new ${topic} message was sent by ${name} (${email}).<br /><br />${message.replaceAll("\n", "<br />")}`,
      "Open contact inbox",
      `${getEmailAppUrl()}/contact`,
    ),
    text: `From: ${input.name} <${input.email}>\nTopic: ${input.topic}\n\n${input.message}`,
    devLink: `${getEmailAppUrl()}/contact`,
  });
}

export async function sendDeveloperBroadcastEmail(input: {
  to: string;
  title: string;
  body: string;
  attachments: NotificationAttachment[];
  ctaLabel: string;
  ctaUrl: string;
}): Promise<SendResult> {
  const appUrl = getEmailAppUrl();
  const link = input.ctaUrl.startsWith("/") ? `${appUrl}${input.ctaUrl}` : input.ctaUrl;
  const attachmentHtml = input.attachments.length
    ? `<div style="margin-top:24px;padding-top:18px;border-top:1px solid rgba(255,255,255,.12)">
        <p style="font-size:13px;font-weight:700;">Attachments</p>
        <ul style="padding-left:20px;line-height:1.9;">
          ${input.attachments.map((file) => `<li><a href="${escapeHtml(file.url)}" style="color:#6ee7b7;">${escapeHtml(file.name)}</a></li>`).join("")}
        </ul>
      </div>`
    : "";
  const bodyHtml = escapeHtml(input.body).replace(/\r?\n/g, "<br />");
  const subject = `${DEVELOPER_NOTIFICATION_SENDER}: ${input.title.replace(/[\r\n]+/g, " ")}`;
  const html = `
    <div style="background:#050816;padding:24px;font-family:system-ui,sans-serif;color:#f5f2ff;">
      <div style="max-width:620px;margin:auto;border:1px solid rgba(255,255,255,.14);border-radius:24px;padding:clamp(20px,5vw,36px);background:#10162b;">
        <p style="margin:0;color:#6ee7b7;font-size:13px;font-weight:700;letter-spacing:.08em;">${DEVELOPER_NOTIFICATION_SENDER}</p>
        <p style="margin:8px 0 0;color:rgba(245,242,255,.55);font-size:12px;">MAKENNA LAB · Announcement</p>
        <h1 style="font-size:25px;line-height:1.25;margin:24px 0 14px;">${escapeHtml(input.title)}</h1>
        <div style="color:rgba(245,242,255,.8);line-height:1.7;overflow-wrap:anywhere;">${bodyHtml}</div>
        ${attachmentHtml}
        <p style="margin:28px 0 0;">
          <a href="${escapeHtml(link)}" style="display:inline-block;border-radius:999px;background:linear-gradient(90deg,#10b981,#4f46e5);padding:13px 22px;color:#fff;text-decoration:none;font-weight:700;">${escapeHtml(input.ctaLabel)}</a>
        </p>
        <p style="margin:24px 0 0;font-size:12px;line-height:1.6;color:rgba(245,242,255,.5);">You received this message from ${DEVELOPER_NOTIFICATION_SENDER} through your MAKENNA LAB account.</p>
      </div>
    </div>`;
  const text = [
    DEVELOPER_NOTIFICATION_SENDER,
    input.title,
    "",
    input.body,
    ...(input.attachments.length
      ? ["", "Attachments:", ...input.attachments.map((file) => `${file.name}: ${file.url}`)]
      : []),
    "",
    `${input.ctaLabel}: ${link}`,
  ].join("\n");

  return send({
    to: input.to,
    subject,
    html,
    text,
    devLink: link,
  });
}

export async function sendChildCredentialsEmail(
  to: string,
  parentName: string,
  childName: string,
  childId: string,
  pin: string,
): Promise<SendResult> {
  const link = `${getEmailAppUrl()}/child/login`;
  return send({
    to,
    subject: `Your child's MAKENNA LAB login details: ${childName}`,
    html: shell(
      "Child account ready",
      `Hi ${escapeHtml(parentName)}, a learning account was created for ${escapeHtml(childName)}. Sign in at the child login page using ID <strong>${escapeHtml(childId)}</strong> and PIN <strong>${escapeHtml(pin)}</strong>. Keep these details private.`,
      "Open child login",
      link,
    ),
    text: `Hi ${parentName}, a learning account was created for ${childName}. Sign in at ${link} with ID ${childId} and PIN ${pin}.`,
    devLink: link,
  });
}

export async function sendChildPinResetEmail(
  to: string,
  parentName: string,
  childName: string,
  childId: string,
  pin: string,
): Promise<SendResult> {
  const link = `${getEmailAppUrl()}/child/login`;
  return send({
    to,
    subject: `New PIN for ${childName}'s MAKENNA LAB account`,
    html: shell(
      "Child PIN reset",
      `Hi ${escapeHtml(parentName)}, the PIN for ${escapeHtml(childName)} was reset. Sign in at the child login page using ID <strong>${escapeHtml(childId)}</strong> and the new PIN <strong>${escapeHtml(pin)}</strong>. Any previous child sessions have been signed out.`,
      "Open child login",
      link,
    ),
    text: `Hi ${parentName}, the PIN for ${childName} was reset. Sign in at ${link} with ID ${childId} and PIN ${pin}. Previous child sessions were signed out.`,
    devLink: link,
  });
}

export type WeeklyDigestChild = {
  name: string;
  lessonsCompleted: number;
  quizzesTaken: number;
  averageQuizScore: number | null;
  xpEarned: number;
  streak: number;
};

/** Monday summary of each child's last seven days of learning. */
export async function sendParentWeeklyDigestEmail(input: {
  to: string;
  parentName: string;
  weekLabel: string;
  children: WeeklyDigestChild[];
}): Promise<SendResult> {
  const link = `${getEmailAppUrl()}/parent/reports`;
  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

  const rows = input.children
    .map((child) => {
      const facts = [
        plural(child.lessonsCompleted, "lesson"),
        plural(child.quizzesTaken, "quiz"),
        child.averageQuizScore === null ? null : `${child.averageQuizScore}% average score`,
        `${child.xpEarned} XP earned`,
        child.streak > 0 ? `${child.streak}-day streak` : null,
      ]
        .filter((fact): fact is string => Boolean(fact))
        .join(" · ");
      return `
        <tr>
          <td style="padding:12px 0;border-bottom:1px solid rgba(255,255,255,.12);vertical-align:top;">
            <strong>${escapeHtml(child.name)}</strong>
          </td>
          <td style="padding:12px 0;border-bottom:1px solid rgba(255,255,255,.12);text-align:right;font-size:13px;color:rgba(245,242,255,.78);">
            ${escapeHtml(facts)}
          </td>
        </tr>`;
    })
    .join("");

  const body = `
    <p style="color:rgba(245,242,255,.75);line-height:1.6;">Here is how ${input.children.length === 1 ? "your child" : "your children"} learned in the week starting ${escapeHtml(input.weekLabel)}.</p>
    <table style="width:100%;margin-top:8px;border-collapse:collapse;color:#f5f2ff;font-size:14px;">${rows}</table>
    <p style="margin-top:20px;"><a href="${link}" style="display:inline-block;border-radius:999px;background:linear-gradient(90deg,#10b981,#4f46e5);padding:12px 24px;color:#fff;text-decoration:none;font-weight:600;">Open full reports</a></p>`;

  const text = [
    `MAKENNA LAB weekly summary — week starting ${input.weekLabel}`,
    ...input.children.map(
      (child) =>
        `${child.name}: ${plural(child.lessonsCompleted, "lesson")}, ${plural(child.quizzesTaken, "quiz")}, ${child.averageQuizScore === null ? "no quiz score" : `${child.averageQuizScore}% average`}, ${child.xpEarned} XP, ${child.streak}-day streak`,
    ),
    `Full reports: ${link}`,
  ].join("\n");

  return send({
    to: input.to,
    subject: "Your MAKENNA LAB week in review",
    html: `
  <div style="background:#050816;padding:32px;font-family:system-ui,sans-serif;color:#f5f2ff;">
    <div style="max-width:560px;margin:auto;border:1px solid rgba(255,255,255,.14);border-radius:24px;padding:32px;background:rgba(255,255,255,.05);">
      <p style="letter-spacing:.18em;font-size:12px;color:#6ee7b7;font-weight:700;">MAKENNA LAB</p>
      <h1 style="font-size:24px;margin:16px 0;">Hi ${escapeHtml(input.parentName)}, here is the week</h1>
      ${body}
      <p style="margin-top:24px;font-size:12px;color:rgba(245,242,255,.5);">You receive this weekly summary because you have a MAKENNA LAB parent account. You can turn it off under Settings → Notifications.</p>
    </div>
  </div>`,
    text,
    devLink: link,
  });
}

export async function sendAdminSetupEmail(
  to: string,
  fullName: string,
  token: string,
): Promise<SendResult> {
  const link = `${getEmailAppUrl()}/admin-setup?token=${encodeURIComponent(token)}`;
  return send({
    to,
    subject: "Set up your MAKENNA LAB developer account",
    html: shell(
      "Activate developer access",
      `Hi ${escapeHtml(fullName)}, use this one-time link to set your password and enrol an authenticator app. Super administrators must use MFA to sign in. The link expires in 24 hours.`,
      "Set up developer access",
      link,
    ),
    text: `Set up your MAKENNA LAB developer account: ${link}`,
    devLink: link,
  });
}
