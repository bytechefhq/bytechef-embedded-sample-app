import { describe, expect, it } from "vitest";

import { formatHttpError } from "@/lib/trigger-api/http-error";

describe("formatHttpError", () => {
  it("usesTheErrorFieldOfAJsonBody", () => {
    expect(formatHttpError(502, "Bad Gateway", JSON.stringify({ error: "Back-end is down" }))).toBe(
      "Back-end is down"
    );
  });

  it("prettyPrintsOtherJsonBodies", () => {
    expect(formatHttpError(400, "Bad Request", '{"errors":[{"code":"USER_INPUT_ERROR"}]}')).toBe(
      JSON.stringify({ errors: [{ code: "USER_INPUT_ERROR" }] }, null, 2)
    );
  });

  it("keepsAPlainTextBody", () => {
    expect(formatHttpError(500, "Internal Server Error", "boom")).toBe("boom");
  });

  it("fallsBackToTheStatusWhenTheBodyIsEmpty", () => {
    expect(formatHttpError(500, "Internal Server Error", "")).toBe("HTTP 500 Internal Server Error");
    expect(formatHttpError(500, "", "  ")).toBe("HTTP 500");
  });
});
