import { expect, test } from "@playwright/test";

const widths = [320, 360, 390, 414];
const modes = ["nav", "quiz", "game", "lesson"];

for (const width of widths) {
  test(`student views avoid horizontal overflow at ${width}px`, async ({ page }) => {
    await page.route("**/api/auth/csrf", (route) => route.fulfill({ json: { csrfToken: "smoke" } }));
    await page.route("**/api/student/notifications/count", (route) => route.fulfill({ json: { count: 0 } }));
    await page.setViewportSize({ width, height: 800 });

    for (const mode of modes) {
      await page.goto(`/student-e2e?mode=${mode}`);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${mode} at ${width}px`).toBeLessThanOrEqual(0);
    }
  });
}
