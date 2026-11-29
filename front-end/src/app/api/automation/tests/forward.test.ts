import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  getToken: vi.fn(async () => {
    throw new Error("connect ECONNREFUSED 127.0.0.1:3001");
  }),
}));

import { forwardToByteChef } from "@/app/api/automation/forward";

describe("forwardToByteChef", () => {
  it("answers502WithAReasonWhenTheTokenBackEndIsDown", async () => {
    const response = await forwardToByteChef("GET", "/integrations");

    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body.error).toContain("Could not get a connected-user token from http://localhost:3001");
    expect(body.error).toContain("ECONNREFUSED");
  });
});
