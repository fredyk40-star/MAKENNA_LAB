import { describe, expect, it } from "vitest";

import { uniqueLocalAssetUrls, withinPackLimit } from "@/lib/pwa/offline-pack";

describe("uniqueLocalAssetUrls", () => {
  it("keeps same-origin public assets and removes duplicates", () => {
    const urls = uniqueLocalAssetUrls([
      {
        sections: [
          { resources: [{ url: "/images/a.png" }, { url: "/images/a.png" }] },
          { resources: [{ url: "/images/b.png" }] },
        ],
      },
    ]);
    expect(urls).toEqual(["/images/a.png", "/images/b.png"]);
  });

  it("excludes authenticated API and external URLs", () => {
    const urls = uniqueLocalAssetUrls([
      {
        sections: [
          {
            resources: [
              { url: "/api/developer/resources/1" },
              { url: "https://cdn.example.com/x.png" },
              { url: "javascript:alert(1)" },
              { url: "" },
            ],
          },
        ],
      },
    ]);
    expect(urls).toEqual([]);
  });
});

describe("withinPackLimit", () => {
  it("requires at least one lesson and respects the cap", () => {
    expect(withinPackLimit(0)).toBe(false);
    expect(withinPackLimit(1)).toBe(true);
    expect(withinPackLimit(41)).toBe(false);
    expect(withinPackLimit(40)).toBe(true);
  });
});
