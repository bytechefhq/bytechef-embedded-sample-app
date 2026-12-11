import { beforeEach, describe, expect, it } from "vitest";

import { recordReply, resetReplyStoreForTests, takeReply } from "@/lib/workflow-builder-agent/reply-store";

describe("reply store", () => {
  beforeEach(() => {
    resetReplyStoreForTests();
  });

  it("returnsAReplyOnlyOnce", () => {
    recordReply("request-1", "done");

    expect(takeReply("request-1")).toBe("done");
    expect(takeReply("request-1")).toBeNull();
  });

  it("returnsNullForAnUnknownRequest", () => {
    expect(takeReply("missing")).toBeNull();
  });
});
