import { describe, expect, it } from "vitest";

import { resourceConfigs } from "@/lib/developer/ui-config";
import { gameSchema } from "@/lib/validation/developer-resources";
import { gameConfigOverridesSchema } from "@/lib/validation/assessment";

const baseGame = { code: "rhyme-time", title: "Rhyme Time" };

function configResult(config: string) {
  return gameSchema.safeParse({ ...baseGame, config });
}

describe("developer game config validation", () => {
  it("accepts a game without a config so defaults apply", () => {
    expect(gameSchema.safeParse(baseGame).success).toBe(true);
    expect(configResult("").success).toBe(true);
  });

  it("accepts known engines and in-range question counts", () => {
    expect(configResult('{"engine":"ordering"}').success).toBe(true);
    expect(configResult('{"engine":"choice-quiz","questionCount":3}').success).toBe(true);
    expect(configResult('{"engine":"sorting","questionCount":20}').success).toBe(true);
    expect(configResult('{"questionCount":6}').success).toBe(true);
  });

  it("keeps engine-specific extra keys", () => {
    const parsed = gameConfigOverridesSchema.safeParse(
      JSON.parse('{"engine":"memory-cards","timeLimitSeconds":90,"difficulty":"easy"}'),
    );
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toMatchObject({ timeLimitSeconds: 90, difficulty: "easy" });
    }
  });

  it("rejects malformed JSON and non-object values", () => {
    expect(configResult("{ broken").success).toBe(false);
    expect(configResult('["ordering"]').success).toBe(false);
    expect(configResult('"ordering"').success).toBe(false);
    expect(configResult("null").success).toBe(false);
  });

  it("rejects unknown engines", () => {
    expect(configResult('{"engine":"maths"}').success).toBe(false);
    expect(configResult('{"engine":"not-real"}').success).toBe(false);
  });

  it("rejects question counts outside the 3-20 range or of the wrong type", () => {
    expect(configResult('{"questionCount":2}').success).toBe(false);
    expect(configResult('{"questionCount":21}').success).toBe(false);
    expect(configResult('{"questionCount":6.5}').success).toBe(false);
    expect(configResult('{"questionCount":"6"}').success).toBe(false);
  });

  it("reports the failing config key in the field error", () => {
    const result = configResult('{"engine":"not-real"}');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain("engine");
    }
  });

  it("documents the accepted config in the Games admin form", () => {
    const field = resourceConfigs.games.fields.find((item) => item.name === "config");
    expect(field?.type).toBe("json");
    expect(field?.help).toContain("3 to 20");
    expect(field?.help).toContain("maths-challenge");
  });
});
