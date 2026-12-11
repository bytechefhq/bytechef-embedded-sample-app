import { beforeEach, describe, expect, it } from "vitest";

import { REPLY_RETENTION_MILLIS } from "@/lib/workflow-builder-agent/constants";
import {
  countRepliesForTests,
  recordReply,
  resetReplyStoreForTests,
  takeReply,
} from "@/lib/workflow-builder-agent/reply-store";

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

  it("keepsAReplyUntilTheRetentionEnds", () => {
    recordReply("request-1", "done", 1_000);

    expect(takeReply("request-1", 1_000 + REPLY_RETENTION_MILLIS)).toBe("done");
  });

  it("dropsAnUntakenReplyAfterTheRetentionOnTake", () => {
    recordReply("request-1", "done", 1_000);

    expect(takeReply("request-1", 1_001 + REPLY_RETENTION_MILLIS)).toBeNull();
    expect(countRepliesForTests()).toBe(0);
  });

  it("dropsUntakenRepliesAfterTheRetentionOnRecord", () => {
    recordReply("request-1", "old", 1_000);
    recordReply("request-2", "recent", 1_000 + REPLY_RETENTION_MILLIS);
    recordReply("request-3", "new", 1_001 + REPLY_RETENTION_MILLIS);

    expect(countRepliesForTests()).toBe(2);
    expect(takeReply("request-1", 1_001 + REPLY_RETENTION_MILLIS)).toBeNull();
    expect(takeReply("request-2", 1_001 + REPLY_RETENTION_MILLIS)).toBe("recent");
  });
});
