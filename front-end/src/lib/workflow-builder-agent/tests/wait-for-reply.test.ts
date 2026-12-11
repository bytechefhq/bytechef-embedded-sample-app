import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { REPLY_TIMEOUT_MILLIS } from "@/lib/workflow-builder-agent/constants";
import {
  MAX_CONSECUTIVE_POLL_FAILURES,
  NO_REPLY_MESSAGE,
  POLL_INTERVAL_MILLIS,
  waitForReply,
} from "@/lib/workflow-builder-agent/wait-for-reply";

function fakeClock() {
  let currentMillis = 0;

  return {
    nowMillis: () => currentMillis,
    sleep: async (millis: number) => {
      currentMillis += millis;
    },
  };
}

describe("waitForReply", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returnsTheReplyWhenItArrives", async () => {
    const clock = fakeClock();
    const replies: (string | null)[] = [null, null, "Built it."];
    const requestedIds: string[] = [];

    const result = await waitForReply(
      "request-1",
      async (requestId) => {
        requestedIds.push(requestId);

        return replies.shift() ?? null;
      },
      clock.nowMillis,
      clock.sleep
    );

    expect(result).toBe("Built it.");
    expect(requestedIds).toEqual(["request-1", "request-1", "request-1"]);
    expect(clock.nowMillis()).toBe(2 * POLL_INTERVAL_MILLIS);
  });

  it("givesUpAfterTheReplyTimeout", async () => {
    const clock = fakeClock();
    let fetchCount = 0;

    const result = await waitForReply(
      "request-2",
      async () => {
        fetchCount += 1;

        return null;
      },
      clock.nowMillis,
      clock.sleep
    );

    expect(result).toBe("No reply from the agent. Check its runs in ByteChef.");
    expect(result).toBe(NO_REPLY_MESSAGE);
    expect(clock.nowMillis()).toBe(REPLY_TIMEOUT_MILLIS);
    expect(fetchCount).toBe(REPLY_TIMEOUT_MILLIS / POLL_INTERVAL_MILLIS);
  });

  it("allowsALongGeneration", () => {
    expect(REPLY_TIMEOUT_MILLIS).toBe(300_000);
  });

  it("keepsPollingThroughATransientError", async () => {
    const clock = fakeClock();
    let fetchCount = 0;

    const result = await waitForReply(
      "request-3",
      async () => {
        fetchCount += 1;

        if (fetchCount === 1) {
          throw new Error("Bad gateway");
        }

        return fetchCount === 3 ? "Built it." : null;
      },
      clock.nowMillis,
      clock.sleep
    );

    expect(result).toBe("Built it.");
    expect(fetchCount).toBe(3);
  });

  it("rejectsAfterConsecutivePollFailures", async () => {
    const clock = fakeClock();
    let fetchCount = 0;

    const waiting = waitForReply(
      "request-4",
      async () => {
        fetchCount += 1;

        throw new Error(`Bad gateway ${fetchCount}`);
      },
      clock.nowMillis,
      clock.sleep
    );

    await expect(waiting).rejects.toThrow(`Bad gateway ${MAX_CONSECUTIVE_POLL_FAILURES}`);
    expect(fetchCount).toBe(MAX_CONSECUTIVE_POLL_FAILURES);
  });

  it("keepsPollingWhenFailuresAreInterleavedWithSuccesses", async () => {
    const clock = fakeClock();
    let fetchCount = 0;

    const result = await waitForReply(
      "request-6",
      async () => {
        fetchCount += 1;

        if (fetchCount === 12) {
          return "Built it.";
        }

        if (fetchCount % 3 === 0) {
          return null;
        }

        throw new Error("Bad gateway");
      },
      clock.nowMillis,
      clock.sleep
    );

    expect(result).toBe("Built it.");
    expect(fetchCount).toBe(12);
  });

  it("stopsWhenTheSignalIsAborted", async () => {
    const clock = fakeClock();
    const abortController = new AbortController();
    let fetchCount = 0;

    const waiting = waitForReply(
      "request-5",
      async () => {
        fetchCount += 1;

        if (fetchCount === 2) {
          abortController.abort(new Error("The chat was closed."));
        }

        return null;
      },
      clock.nowMillis,
      clock.sleep,
      abortController.signal
    );

    await expect(waiting).rejects.toThrow("The chat was closed.");
    expect(fetchCount).toBe(2);
  });
});
