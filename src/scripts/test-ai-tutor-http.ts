import "../lib/db/env";

import assert from "node:assert/strict";

import { and, desc, eq, inArray, like, or } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  aiConversations,
  aiMessages,
  aiSafetyEvents,
  aiUsageLogs,
  auditLogs,
  childCredentials,
  childSessions,
  children,
  parentConsents,
  parentProfiles,
  users,
} from "@/lib/db/schema";
import { yearsAgoIso } from "@/lib/parent/age";
import type { ChildCreateInput } from "@/lib/validation/parent";
import { isGeminiConfigured } from "@/services/ai-provider";
import { registerParent, verifyEmail } from "@/services/auth";
import { createChild } from "@/services/parent";

// Never send real email from automated tests; capture preview links instead.
process.env.EMAIL_PREVIEW_LINKS = "1";

/**
 * End-to-end AI tutor HTTP checks against a running dev server.
 *
 *   npm run dev -- -p 3100
 *   TEST_BASE_URL=http://localhost:3100 npm run test:ai-tutor:http
 */
const base = process.env.TEST_BASE_URL ?? "http://localhost:3100";
const suffix = Date.now().toString(36);
const emailPrefix = `ai-tutor-http-${suffix}`;
const parentPassword = "Violet-Tiger-42!Lab";
const childPin = "482913";
const createdUserIds: string[] = [];
const createdChildIds: string[] = [];

class SmokeError extends Error {}

class Jar {
  private values = new Map<string, string>();

  absorb(response: Response): void {
    for (const line of response.headers.getSetCookie()) {
      const [pair] = line.split(";");
      const index = pair.indexOf("=");
      if (index > -1) {
        this.values.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
      }
    }
  }

  get(name: string): string | undefined {
    return this.values.get(name);
  }

  addParentSessionFrom(other: Jar): void {
    const token = other.get("makenna_session");
    if (token) this.values.set("makenna_session", token);
  }

  remove(name: string): void {
    this.values.delete(name);
  }

  header(): string {
    return [...this.values].map(([name, value]) => `${name}=${value}`).join("; ");
  }
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  assert.ok(value && typeof value === "object" && !Array.isArray(value), `${label}: expected an object`);
  return value as Record<string, unknown>;
}

function asArray(value: unknown, label: string): unknown[] {
  assert.ok(Array.isArray(value), `${label}: expected an array`);
  return value as unknown[];
}

function asString(value: unknown, label: string): string {
  assert.ok(typeof value === "string" && value.length > 0, `${label}: expected a non-empty string`);
  return value;
}

async function request(
  jar: Jar | null,
  path: string,
  body?: unknown,
  csrfToken?: string,
  method: "POST" | "PATCH" | "DELETE" = "POST",
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (jar?.header()) headers.Cookie = jar.header();
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (csrfToken) headers["X-CSRF-Token"] = csrfToken;
  return fetch(`${base}${path}`, {
    method: body === undefined ? "GET" : method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
    signal: AbortSignal.timeout(30_000),
  });
}

async function json(response: Response, label: string): Promise<Record<string, unknown>> {
  try {
    return asRecord(await response.json(), label);
  } catch (error) {
    if (error instanceof SmokeError || (error instanceof Error && error.name === "AssertionError")) throw error;
    throw new SmokeError(`${label}: expected a JSON response`);
  }
}

function assertNoSecrets(value: unknown): void {
  const serialised = JSON.stringify(value) ?? "";
  assert.doesNotMatch(
    serialised,
    /pinHash|passwordHash|tokenHash|pin_hash|password_hash|token_hash|\$argon2id\$|GEMINI_API_KEY/i,
    "Response contained a sensitive field",
  );
  const key = process.env.GEMINI_API_KEY?.trim();
  if (key) {
    assert.ok(!serialised.includes(key), "Response contained the Gemini API key");
  }
}

async function captureLink(run: () => Promise<unknown>): Promise<string> {
  const original = console.warn;
  const lines: string[] = [];
  console.warn = (...args: unknown[]) => {
    lines.push(args.map(String).join(" "));
  };
  try {
    await run();
  } finally {
    console.warn = original;
  }
  const line = lines.find((value) => value.includes("Link: "));
  assert.ok(line, "Expected a development email link");
  const token = new URL(line.split("Link: ")[1]!.trim()).searchParams.get("token");
  assert.ok(token, "Expected a token in the development email link");
  return token;
}

async function csrfJar(): Promise<{ jar: Jar; csrfToken: string }> {
  const response = await request(null, "/api/auth/csrf");
  assert.equal(response.status, 200, "CSRF endpoint did not respond");
  const body = await json(response, "CSRF response");
  const csrfToken = asString(body.csrfToken, "CSRF token");
  assert.match(response.headers.getSetCookie().join(" | "), /makenna_csrf=/);
  const jar = new Jar();
  jar.absorb(response);
  assertNoSecrets(body);
  return { jar, csrfToken };
}

async function loginChildHttp(
  username: string,
  pin: string,
  parentSession: Jar,
): Promise<{ jar: Jar; csrfToken: string }> {
  const { jar, csrfToken } = await csrfJar();
  jar.addParentSessionFrom(parentSession);
  const response = await request(jar, "/api/student/login", { username, pin }, csrfToken);
  assert.equal(response.status, 200, "Child login did not succeed");
  jar.absorb(response);
  jar.remove("makenna_session");
  const body = await json(response, "child login response");
  assertNoSecrets(body);
  assert.equal(body.ok, true, "Child login response was not ok");
  assert.match(response.headers.getSetCookie().join(" | "), /makenna_child_session=/);
  return { jar, csrfToken };
}

async function loginParentHttp(email: string): Promise<{ jar: Jar; csrfToken: string }> {
  const { jar, csrfToken } = await csrfJar();
  const response = await request(jar, "/api/auth/login", { email, password: parentPassword }, csrfToken);
  assert.equal(response.status, 200, "Parent login did not succeed");
  jar.absorb(response);
  assertNoSecrets(await json(response, "parent login response"));
  assert.match(response.headers.getSetCookie().join(" | "), /makenna_session=/);
  return { jar, csrfToken };
}

async function createVerifiedParent(): Promise<string> {
  const email = `${emailPrefix}@example.com`;
  const token = await captureLink(() =>
    registerParent({
      fullName: "AI Tutor HTTP Parent",
      email,
      password: parentPassword,
      confirmPassword: parentPassword,
      acceptTerms: true,
      guardianConfirmation: true,
      privacyConsent: true,
    }),
  );
  await verifyEmail(token);
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  assert.ok(user, "Verified parent was not created");
  createdUserIds.push(user!.id);
  return user!.id;
}

async function createTutorTestChild(parentId: string): Promise<{ id: string; username: string }> {
  const input: ChildCreateInput = {
    firstName: "Tutor",
    lastName: "HTTP",
    dateOfBirth: yearsAgoIso(10),
    schoolClass: "Basic 5",
    learningInterests: ["maths"],
    avatarId: "emerald",
    username: `tutorlearner${suffix}`,
    pin: childPin,
    confirmPin: childPin,
    consent: true,
  };
  const child = await createChild(parentId, input);
  createdChildIds.push(child.id);
  return { id: child.id, username: child.username };
}

async function cleanup(): Promise<void> {
  if (createdChildIds.length) {
    const conversations = await db
      .select({ id: aiConversations.id })
      .from(aiConversations)
      .where(inArray(aiConversations.childId, createdChildIds));
    if (conversations.length) {
      await db.delete(aiMessages).where(inArray(aiMessages.conversationId, conversations.map((row) => row.id)));
    }
    await db.delete(aiConversations).where(inArray(aiConversations.childId, createdChildIds));
    await db.delete(childSessions).where(inArray(childSessions.childId, createdChildIds));
    await db.delete(parentConsents).where(inArray(parentConsents.childId, createdChildIds));
    await db.delete(childCredentials).where(inArray(childCredentials.childId, createdChildIds));
    await db.delete(children).where(inArray(children.id, createdChildIds));
  }
  if (createdUserIds.length) {
    await db.delete(aiUsageLogs).where(inArray(aiUsageLogs.userId, createdUserIds));
    await db.delete(aiSafetyEvents).where(inArray(aiSafetyEvents.userId, createdUserIds));
    const auditConditions = [
      inArray(auditLogs.actorId, createdUserIds),
      inArray(auditLogs.entityId, createdUserIds),
    ];
    if (createdChildIds.length) {
      auditConditions.push(inArray(auditLogs.actorId, createdChildIds));
      auditConditions.push(inArray(auditLogs.entityId, createdChildIds));
    }
    await db.delete(auditLogs).where(or(...auditConditions)!);
    await db.delete(parentProfiles).where(inArray(parentProfiles.userId, createdUserIds));
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
}

function redact(message: string): string {
  const key = process.env.GEMINI_API_KEY?.trim();
  let cleaned = key ? message.replaceAll(key, "[redacted]") : message;
  cleaned = cleaned.replace(/AIza[0-9A-Za-z_-]{10,}|AQ\.[0-9A-Za-z_-]{10,}/g, "[redacted]");
  return cleaned;
}

async function main(): Promise<void> {
  console.log("Running AI tutor HTTP tests…\n");
  await db.delete(users).where(like(users.email, `${emailPrefix}%`));

  try {
    // 1. Anonymous and stale student access cannot reach the tutor.
    const anonymousPage = await request(null, "/student/ai-tutor");
    assert.equal(anonymousPage.status, 307, "Anonymous tutor page did not redirect to student login");
    assert.match(
      anonymousPage.headers.get("location") ?? "",
      /\/student\/login/,
      "Anonymous tutor page redirect was not to student login",
    );

    const anonymousPost = await request(null, "/api/student/ai-tutor", { message: "What is one half?" });
    assert.ok(
      anonymousPost.status === 401 || anonymousPost.status === 307,
      "Unauthenticated tutor POST was not rejected",
    );
    if (anonymousPost.status === 307) {
      assert.match(
        anonymousPost.headers.get("location") ?? "",
        /\/student\/login/,
        "Unauthenticated tutor POST redirect was not to student login",
      );
    }

    const anonymousDeveloper = await request(null, "/api/developer/ai/tutor/config");
    assert.equal(anonymousDeveloper.status, 401, "Developer tutor config is not protected");
    assertNoSecrets(await json(anonymousDeveloper, "developer config response"));

    const stale = await csrfJar();
    stale.jar.absorb(new Response(null, {
      headers: { "set-cookie": "makenna_child_session=not-a-valid-session; Path=/" },
    }));
    const stalePost = await request(
      stale.jar,
      "/api/student/ai-tutor",
      { message: "What is one half?" },
      stale.csrfToken,
    );
    assert.equal(stalePost.status, 401, "A stale child session was not rejected with 401");
    assertNoSecrets(await json(stalePost, "stale session response"));
    console.log("✓ unauthenticated tutor access is rejected and the page redirects to student login");

    // 2. A parent must explicitly enable the tutor for the child.
    const parentId = await createVerifiedParent();
    const parentSession = await loginParentHttp(`${emailPrefix}@example.com`);
    const child = await createTutorTestChild(parentId);
    const childSession = await loginChildHttp(child.username, childPin, parentSession.jar);

    const disabled = await request(
      childSession.jar,
      "/api/student/ai-tutor",
      { message: "What is one half?" },
      childSession.csrfToken,
    );
    assert.equal(disabled.status, 401, "Disabled parent permission did not block the tutor API");
    assertNoSecrets(await json(disabled, "disabled tutor response"));
    console.log("✓ disabled parent permission blocks the student tutor API");

    // 3. Live generation is skipped only when the key is absent.
    if (isGeminiConfigured()) {
      const parentSession = await loginParentHttp(`${emailPrefix}@example.com`);
      const enabled = await request(
        parentSession.jar,
        `/api/parent/children/${child.id}/permissions`,
        {
          aiTutorEnabled: true,
          lessonsEnabled: true,
          quizzesEnabled: true,
          gamesEnabled: true,
        },
        parentSession.csrfToken,
        "PATCH",
      );
      assert.equal(enabled.status, 200, "Parent could not enable the AI tutor");
      assertNoSecrets(await json(enabled, "permissions response"));

      const sent = await request(
        childSession.jar,
        "/api/student/ai-tutor",
        { message: "What is one half?" },
        childSession.csrfToken,
      );
      const sentBody = await json(sent, "tutor response");
      assertNoSecrets(sentBody);
      const rateLimited =
        sent.status === 429 &&
        asRecord(sentBody.error ?? {}, "tutor error").code === "too_many_attempts";
      if (rateLimited) {
        console.log("• skipped live tutor generation checks: Gemini rate limit reached");
      } else {
        assert.equal(
          sent.status,
          200,
          `Live tutor POST did not succeed: ${redact(JSON.stringify(sentBody))}`,
        );
        assert.equal(sentBody.ok, true, "Live tutor response was not ok");

        const conversation = asRecord(sentBody.conversation, "tutor conversation");
        const conversationId = asString(conversation.id, "tutor conversation id");
        const messages = asArray(conversation.messages, "tutor conversation messages");
        const assistant = messages
          .map((message, index) => asRecord(message, `tutor message ${index + 1}`))
          .find((message) => message.role === "assistant");
        assert.ok(assistant, "Tutor conversation did not contain an assistant answer");
        const answer = asString(assistant!.content, "tutor answer");
        assert.ok(answer.trim().length > 0, "Tutor answer was empty");
        assert.ok(
          !answer.includes(process.env.GEMINI_API_KEY!.trim()),
          "Tutor answer contained the Gemini API key",
        );
        console.log("✓ enabled tutor returns a conversation with a key-free assistant answer");

        const reset = await request(
          childSession.jar,
          `/api/student/ai-tutor?conversationId=${encodeURIComponent(conversationId)}`,
          { conversationId },
          childSession.csrfToken,
          "DELETE",
        );
        assert.ok(
          reset.status === 200 || reset.status === 204,
          "Deleting the tutor conversation did not succeed",
        );
        if (reset.status !== 204) {
          assertNoSecrets(await json(reset, "reset response"));
        }
        const remaining = await db
          .select({ id: aiMessages.id })
          .from(aiMessages)
          .where(and(eq(aiMessages.conversationId, conversationId), eq(aiMessages.role, "assistant")));
        assert.equal(remaining.length, 0, "Reset did not remove the assistant answer");
        console.log("✓ deleting a tutor conversation clears its messages");
      }
    } else {
      console.log("• skipped live tutor generation checks: GEMINI_API_KEY is not configured");
    }
  } catch (error) {
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.error("AI tutor HTTP test failed:", redact(message));
    if (createdUserIds.length) {
      const [usage] = await db
        .select({ errorDetails: aiUsageLogs.errorDetails })
        .from(aiUsageLogs)
        .where(inArray(aiUsageLogs.userId, createdUserIds))
        .orderBy(desc(aiUsageLogs.createdAt))
        .limit(1);
      if (usage?.errorDetails) console.error("Provider detail:", redact(usage.errorDetails));
    }
    process.exitCode = 1;
  } finally {
    await cleanup();
  }

  if (!process.exitCode) console.log("\nAI tutor HTTP tests passed.");
}

void main().then(() => process.exit(process.exitCode ?? 0));
