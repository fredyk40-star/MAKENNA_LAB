import { beforeEach, describe, expect, it, vi } from "vitest";

const { db } = vi.hoisted(() => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
  },
}));

vi.mock("@/lib/auth/child-session", () => ({
  getCurrentChildId: vi.fn().mockResolvedValue("child-1"),
}));
vi.mock("@/lib/db", () => ({
  db,
}));
vi.mock("@/services/rewards", () => ({
  touchStreak: vi.fn(),
}));
vi.mock("server-only", () => ({}));

import { POST } from "@/app/api/learning/progress/route";

describe("learning progress API rewards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.select.mockReturnValue({
      from: () => ({ where: async () => [] }),
    });
    db.insert.mockReturnValue({
      values: async () => undefined,
    });
  });

  it("rejects reward keys that are not known learning milestones", async () => {
    const request = new Request("http://localhost/api/learning/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ letterId: "letter-1", rewardKey: "unrecognized_reward" }),
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      error: { code: "validation" },
    });
  });

  it("accepts each newly added ABC game reward", async () => {
    const rewardKeys = [
      "memory_match_master",
      "word_builder_completed",
      "letter_pop_champion",
      "rhyme_blender_completed",
      "brain_puzzle_star",
    ];

    for (const rewardKey of rewardKeys) {
      const request = new Request("http://localhost/api/learning/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ letterId: "letter-1", rewardKey }),
      });

      const response = await POST(request);

      expect(response.status, rewardKey).toBe(200);
      await expect(response.json()).resolves.toMatchObject({ ok: true });
    }

    expect(db.insert).toHaveBeenCalledTimes(rewardKeys.length * 2);
  });
});
