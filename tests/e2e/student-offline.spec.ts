import { expect, test, type Page } from "@playwright/test";

const csrfResponse = { csrfToken: "browser-test-csrf" };

async function setupPage(page: Page) {
  await page.route("**/api/auth/csrf", (route) =>
    route.fulfill({ json: csrfResponse }),
  );
  await page.route("**/api/student/notifications/count", (route) =>
    route.fulfill({ json: { count: 0 } }),
  );
}

async function pendingCount(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("makenna-pwa", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<number>((resolve, reject) => {
        const request = database
          .transaction("pending-submissions", "readonly")
          .objectStore("pending-submissions")
          .count();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally {
      database.close();
    }
  });
}

test("mobile student navigation fits a narrow screen and opens More", async ({ page }) => {
  await setupPage(page);
  await page.setViewportSize({ width: 320, height: 720 });
  const countResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/student/notifications/count"),
  );
  await page.goto("/student-e2e?mode=nav");
  await countResponse;

  const navigation = page.getByRole("navigation", { name: "Student quick navigation" });
  const moreButton = navigation.getByRole("button", { name: "More" });
  await expect(moreButton).toBeVisible();
  const bounds = await navigation.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { left: rect.left, right: rect.right, width: rect.width };
  });
  expect(bounds.left).toBeGreaterThanOrEqual(0);
  expect(bounds.right).toBeLessThanOrEqual(320);

  await moreButton.click();
  await expect(moreButton).toHaveAttribute("aria-expanded", "true");
  await expect(navigation.getByRole("link", { name: /Notifications/ })).toBeVisible();
});

test("quiz answers queue offline and replay when connectivity returns", async ({ page, context }) => {
  await setupPage(page);
  let submittedAnswers: unknown;
  await page.route("**/api/student/quizzes/quiz-e2e-offline/start", (route) =>
    route.fulfill({
      json: {
        ok: true,
        attempt: {
          attemptId: "attempt-e2e-quiz",
          quizId: "quiz-e2e-offline",
          title: "Offline quiz check",
          mode: "quiz",
          topic: null,
          timeLimitSeconds: null,
          questionOrder: ["question-e2e"],
          questions: [{
            id: "question-e2e",
            position: 1,
            prompt: "What is 2 + 2?",
            questionType: "mcq",
            marks: 1,
            options: [
              { id: "option-four", content: "4" },
              { id: "option-five", content: "5" },
            ],
            answerable: true,
          }],
          startedAt: new Date().toISOString(),
          expiresAt: null,
        },
      },
    }),
  );
  await page.route("**/api/student/quizzes/attempts/attempt-e2e-quiz/submit", async (route) => {
    if (!(await page.evaluate(() => navigator.onLine))) {
      await route.abort("internetdisconnected");
      return;
    }
    submittedAnswers = route.request().postDataJSON();
    await route.fulfill({
      json: {
        ok: true,
        result: {
          attemptId: "attempt-e2e-quiz",
          score: 100,
          correctAnswers: 1,
          totalQuestions: 1,
          passed: true,
          xpAwarded: 5,
          certificate: null,
        },
      },
    });
  });

  await page.goto("/student-e2e?mode=quiz");
  const startButton = page.getByRole("button", { name: "Start assessment" });
  await expect(startButton).toBeEnabled();
  await startButton.click();
  await page.getByRole("button", { name: /4/ }).click();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Finish assessment" }).click();
  await expect(page.getByText("Answer saved offline")).toBeVisible();
  await expect.poll(() => pendingCount(page)).toBe(1);

  await context.setOffline(false);
  await expect(page.getByText("1 learning update synced.")).toBeVisible();
  await expect.poll(() => pendingCount(page)).toBe(0);
  expect(submittedAnswers).toMatchObject({
    answers: [{ questionId: "question-e2e", optionId: "option-four" }],
  });
});

test("game answers queue offline and replay when connectivity returns", async ({ page, context }) => {
  await setupPage(page);
  let submittedAnswers: unknown;
  await page.route("**/api/student/games/game-e2e-offline/start", (route) =>
    route.fulfill({
      json: {
        ok: true,
        session: {
          sessionId: "session-e2e-game",
          gameId: "game-e2e-offline",
          code: "e2e-offline",
          title: "Offline game check",
          engine: "maths-challenge",
          ageBand: "8-11",
          timeLimitSeconds: 60,
          items: [{ itemId: "item-e2e", prompt: "What is 2 + 2?", choices: ["4", "5"] }],
          startedAt: new Date().toISOString(),
        },
      },
    }),
  );
  await page.route("**/api/student/games/sessions/session-e2e-game/submit", async (route) => {
    if (!(await page.evaluate(() => navigator.onLine))) {
      await route.abort("internetdisconnected");
      return;
    }
    submittedAnswers = route.request().postDataJSON();
    await route.fulfill({
      json: {
        ok: true,
        result: {
          sessionId: "session-e2e-game",
          gameId: "game-e2e-offline",
          score: 100,
          correctCount: 1,
          totalCount: 1,
          xpAwarded: 5,
          starsAwarded: 1,
          duplicate: false,
          details: [],
        },
      },
    });
  });

  await page.goto("/student-e2e?mode=game");
  const playButton = page.getByRole("button", { name: "Play now" });
  await expect(playButton).toBeEnabled();
  await playButton.click();
  await page.locator("select").selectOption("4");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Finish game" }).click();
  await expect(page.getByText("Score saved offline")).toBeVisible();
  await expect.poll(() => pendingCount(page)).toBe(1);

  await context.setOffline(false);
  await expect(page.getByText("1 learning update synced.")).toBeVisible();
  await expect.poll(() => pendingCount(page)).toBe(0);
  expect(submittedAnswers).toMatchObject({
    answers: [{ itemId: "item-e2e", response: "4" }],
  });
});

test("offline lesson answers stay pending until server verification", async ({ page, context }) => {
  await setupPage(page);
  let submittedAnswers: unknown;
  await page.route("**/api/student/lessons/lesson-e2e-offline/complete", async (route) => {
    if (!(await page.evaluate(() => navigator.onLine))) {
      await route.abort("internetdisconnected");
      return;
    }
    submittedAnswers = route.request().postDataJSON();
    await route.fulfill({
      json: {
        ok: true,
        result: {
          lessonId: "lesson-e2e-offline",
          status: "completed",
          progressPercent: 100,
          xpAwarded: 10,
          achievementUnlocked: false,
          completed: true,
          xpEligible: true,
          exerciseFeedback: [{
            exerciseId: "550e8400-e29b-41d4-a716-446655440000",
            state: "correct",
          }],
        },
      },
    });
  });

  await page.goto("/student-e2e?mode=lesson");
  const finishButton = page.getByRole("button", { name: "Finish lesson" });
  await expect(finishButton).toBeEnabled();
  await page.getByLabel("Your answer").fill("4");
  await context.setOffline(true);
  await finishButton.click();
  await expect(page.getByText(/pending server verification/)).toBeVisible();
  await expect(finishButton).toBeDisabled();
  await expect.poll(() => pendingCount(page)).toBe(1);

  await context.setOffline(false);
  await expect(page.getByText("Lesson complete! You earned 10 XP.")).toBeVisible();
  await expect.poll(() => pendingCount(page)).toBe(0);
  expect(submittedAnswers).toMatchObject({
    progressPercent: 100,
    exerciseAnswers: [{
      exerciseId: "550e8400-e29b-41d4-a716-446655440000",
      response: "4",
    }],
  });
});
