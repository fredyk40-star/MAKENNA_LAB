import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/maintenance", () => ({
  getMaintenanceState: vi.fn(async () => ({ enabled: false, message: "" })),
}));

import { proxy } from "@/proxy";

describe("child portal proxy access", () => {
  it("allows students to open the login page and submit credentials without a parent session", async () => {
    const pageRequest = new NextRequest("https://makenna.test/student/login");
    const apiRequest = new NextRequest("https://makenna.test/api/student/login", {
      method: "POST",
    });

    const pageResponse = await proxy(pageRequest);
    const apiResponse = await proxy(apiRequest);

    expect(pageResponse.headers.get("x-middleware-next")).toBe("1");
    expect(apiResponse.headers.get("x-middleware-next")).toBe("1");
  });

  it("still protects student learning pages without a child session", async () => {
    const request = new NextRequest("https://makenna.test/student/dashboard");

    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://makenna.test/student/login?next=%2Fstudent%2Fdashboard",
    );
  });

  it("allows child routes with a child session without requiring a parent session", async () => {
    const request = new NextRequest("https://makenna.test/child/123-numbers", {
      headers: { cookie: "makenna_child_session=child-session-token" },
    });

    const response = await proxy(request);

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("redirects unauthenticated child routes to child login, not parent login", async () => {
    const request = new NextRequest("https://makenna.test/child/123-numbers", {
      headers: { cookie: "makenna_session=parent-session-token" },
    });

    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://makenna.test/child/login?error=session",
    );
  });

  it("keeps the child login route public", async () => {
    const request = new NextRequest("https://makenna.test/child/login");

    const response = await proxy(request);

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
