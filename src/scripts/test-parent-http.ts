import "../lib/db/env";

import assert from "node:assert/strict";

import { like, or } from "drizzle-orm";

import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { yearsAgoIso } from "@/lib/parent/age";
import { registerParent, verifyEmail } from "@/services/auth";

// Never send real email from automated tests; capture preview links instead.
process.env.EMAIL_PREVIEW_LINKS = "1";

/**
 * End-to-end parent portal checks against a running dev server.
 *
 *   npm run dev -- -p 3100
 *   TEST_BASE_URL=http://localhost:3100 npm run test:parent:http
 */
const base = process.env.TEST_BASE_URL ?? "http://localhost:3100";
const suffix = Date.now().toString(36);
const emailPrefix = `parent-http-test-${suffix}`;
const password = "Violet-Tiger-42!Lab";
const childPin = "482913";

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

  header(): string {
    return [...this.values].map(([name, value]) => `${name}=${value}`).join("; ");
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
  assert.ok(token);
  return token;
}

async function request(
  jar: Jar | null,
  path: string,
  body?: unknown,
  csrfToken?: string,
  method: "POST" | "PATCH" = "POST",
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
  });
}

async function json(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

function assertNoSecrets(value: unknown): void {
  const serialised = JSON.stringify(value);
  assert.doesNotMatch(serialised, /pinHash|passwordHash|tokenHash|pin_hash|password_hash|\$argon2id\$/i);
}

async function createVerifiedParent(tag: string): Promise<{ email: string; password: string }> {
  const email = `${emailPrefix}-${tag}@example.com`;
  const token = await captureLink(() =>
    registerParent({
      fullName: `HTTP Parent ${tag}`,
      email,
      password,
      confirmPassword: password,
      acceptTerms: true,
      guardianConfirmation: true,
      privacyConsent: true,
    }),
  );
  await verifyEmail(token);
  return { email, password };
}

async function login(email: string, accountPassword: string): Promise<{ jar: Jar; csrfToken: string }> {
  const csrfResponse = await request(null, "/api/auth/csrf");
  assert.equal(csrfResponse.status, 200);
  const { csrfToken } = (await csrfResponse.json()) as { csrfToken: string };
  assert.ok(csrfToken);

  const jar = new Jar();
  jar.absorb(csrfResponse);
  const response = await request(jar, "/api/auth/login", {
    email,
    password: accountPassword,
  }, csrfToken);
  assert.equal(response.status, 200);
  jar.absorb(response);
  assertNoSecrets(await json(response));
  return { jar, csrfToken };
}

async function main() {
  console.log("Running Phase 5 parent portal HTTP tests…\n");

  await db
    .delete(users)
    .where(or(like(users.email, "parent-http-test-%"), like(users.email, "http-test-%")));

  // 1. Anonymous access to protected APIs and pages is rejected.
  const anonymousApi = await request(null, "/api/parent/children");
  assert.equal(anonymousApi.status, 307);
  assert.match(anonymousApi.headers.get("location") ?? "", /\/login\?next=%2Fapi%2Fparent%2Fchildren/);
  const anonymousPage = await request(null, "/parent/dashboard");
  assert.equal(anonymousPage.status, 307);
  assert.match(anonymousPage.headers.get("location") ?? "", /\/login\?next=%2Fparent%2Fdashboard/);
  const stale = new Jar();
  stale.absorb(new Response(null, {
    headers: { "set-cookie": "makenna_session=not-a-valid-session; Path=/" },
  }));
  const staleApi = await request(stale, "/api/parent/children");
  assert.equal(staleApi.status, 401);
  console.log("✓ anonymous and stale sessions cannot reach the parent portal");

  // 2. A verified account signs in and receives a hash-free user object.
  const parentA = await createVerifiedParent("a");
  const { jar, csrfToken } = await login(parentA.email, parentA.password);
  console.log("✓ verified parent can sign in without receiving hashes");

  // 3. State-changing requests without CSRF are rejected.
  const noCsrf = await request(jar, "/api/parent/children", {
    firstName: "No Csrf",
    dateOfBirth: yearsAgoIso(8),
    schoolClass: "Basic 3",
    learningInterests: ["science"],
    avatarId: "emerald",
    pin: childPin,
    confirmPin: childPin,
  });
  assert.equal(noCsrf.status, 403);
  console.log("✓ parent mutations require a valid CSRF token");

  // 4. Create a child through HTTP; the DTO contains no credential material.
  const payload = {
    firstName: "Kwame",
    lastName: "HTTP",
    dateOfBirth: yearsAgoIso(8),
    schoolClass: "Basic 3",
    learningInterests: ["science", "reading"],
    avatarId: "emerald",
    username: `learner${suffix}`,
    pin: childPin,
    confirmPin: childPin,
  };
  const createdResponse = await request(jar, "/api/parent/children", payload, csrfToken);
  assert.equal(createdResponse.status, 201);
  const createdBody = await json(createdResponse);
  assertNoSecrets(createdBody);
  const child = createdBody.child as Record<string, unknown>;
  assert.equal(typeof child.id, "string");
  assert.equal(child.username, payload.username);
  assert.equal((child.ageGroup as Record<string, unknown>).code, "young_discoverers");
  assert.equal(child.status, "active");
  assert.equal(child.aiTutorEnabled, false);
  const childId = child.id as string;
  console.log("✓ child profile is created with a safe DTO and default AI Tutor off");

  // 5. Listing is scoped and hash-free.
  const listResponse = await request(jar, "/api/parent/children");
  assert.equal(listResponse.status, 200);
  const listBody = await json(listResponse);
  assertNoSecrets(listBody);
  assert.equal((listBody.children as unknown[]).length, 1);

  // 6. Profile, status, permission, PIN and deletion operations work over HTTP.
  const updateResponse = await request(jar, `/api/parent/children/${childId}`, {
    firstName: "Kwame Jr",
    lastName: "HTTP",
    dateOfBirth: payload.dateOfBirth,
    schoolClass: "Basic 4",
    learningInterests: ["maths", "coding"],
    avatarId: "indigo",
  }, csrfToken, "PATCH");
  assert.equal(updateResponse.status, 200);
  const updated = ((await json(updateResponse)).child) as Record<string, unknown>;
  assert.equal(updated.schoolClass, "Basic 4");
  assertNoSecrets(updated);

  const pauseResponse = await request(jar, `/api/parent/children/${childId}/status`, {
    status: "paused",
  }, csrfToken);
  assert.equal(pauseResponse.status, 200);
  assert.equal(((await json(pauseResponse)).child as Record<string, unknown>).status, "paused");

  const permissionResponse = await request(jar, `/api/parent/children/${childId}/permissions`, {
    aiTutorEnabled: true,
    lessonsEnabled: true,
    quizzesEnabled: false,
    gamesEnabled: true,
  }, csrfToken, "PATCH");
  assert.equal(permissionResponse.status, 200);
  const permitted = ((await json(permissionResponse)).child) as Record<string, unknown>;
  assert.equal(permitted.aiTutorEnabled, true);
  assert.equal(permitted.quizzesEnabled, false);
  assertNoSecrets(permitted);

  const pinResponse = await request(jar, `/api/parent/children/${childId}/pin`, {
    pin: "573914",
    confirmPin: "573914",
  }, csrfToken);
  assert.equal(pinResponse.status, 200);
  const pinBody = await json(pinResponse);
  assertNoSecrets(pinBody);
  assert.deepEqual(Object.keys(pinBody).sort(), ["ok", "pinUpdatedAt"]);

  const deletionResponse = await request(jar, `/api/parent/children/${childId}/deletion-request`, {
    reason: "The child no longer needs this learning profile.",
  }, csrfToken);
  assert.equal(deletionResponse.status, 200);
  assertNoSecrets(await json(deletionResponse));
  console.log("✓ profile, access, permissions, PIN and deletion APIs work over HTTP");

  // 7. A second parent cannot read or modify the first parent's child.
  const parentB = await createVerifiedParent("b");
  const other = await login(parentB.email, parentB.password);
  const foreignGet = await request(other.jar, `/api/parent/children/${childId}`);
  assert.equal(foreignGet.status, 404);
  const foreignPatch = await request(other.jar, `/api/parent/children/${childId}`, {
    firstName: "Stolen",
    lastName: "HTTP",
    dateOfBirth: payload.dateOfBirth,
    schoolClass: "Basic 9",
    learningInterests: ["science"],
    avatarId: "rose",
  }, other.csrfToken, "PATCH");
  assert.equal(foreignPatch.status, 404);
  const foreignStatus = await request(other.jar, `/api/parent/children/${childId}/status`, {
    status: "active",
  }, other.csrfToken);
  assert.equal(foreignStatus.status, 404);
  assert.equal(((await json(await request(other.jar, "/api/parent/children"))).children as unknown[]).length, 0);
  console.log("✓ cross-parent HTTP access returns 404 for every child operation");

  // 8. Authenticated portal HTML never embeds credential hashes.
  const page = await request(jar, "/parent/dashboard");
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.doesNotMatch(html, /\$argon2id\$|pinHash|passwordHash/i);
  console.log("✓ rendered parent dashboard contains no credential hashes");

  await db.delete(users).where(like(users.email, `${emailPrefix}%`));

  console.log("\nAll Phase 5 parent portal HTTP tests passed.");
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("\nParent HTTP test failed:", error);
    process.exit(1);
  });
