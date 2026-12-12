import { describe, expect, it } from "vitest";

import { resolvePlaygroundTabId } from "@/lib/playground-tabs";

const TAB_IDS = ["built", "code"] as const;

describe("resolvePlaygroundTabId", () => {
  it("selects the first tab without a tab parameter", () => {
    expect(resolvePlaygroundTabId(null, TAB_IDS)).toBe("built");
  });

  it("selects the tab the parameter names", () => {
    expect(resolvePlaygroundTabId("code", TAB_IDS)).toBe("code");
  });

  it("falls back to the first tab for an unknown tab", () => {
    expect(resolvePlaygroundTabId("foo", TAB_IDS)).toBe("built");
  });

  it("falls back to the first tab for an empty parameter", () => {
    expect(resolvePlaygroundTabId("", TAB_IDS)).toBe("built");
  });
});
