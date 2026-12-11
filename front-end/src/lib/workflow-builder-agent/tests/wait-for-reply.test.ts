import { describe, expect, it } from "vitest";

import { REPLY_TIMEOUT_MILLIS } from "@/lib/workflow-builder-agent/constants";
import { NO_REPLY_MESSAGE, POLL_INTERVAL_MILLIS, waitForReply } from "@/lib/workflow-builder-agent/wait-for-reply";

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
    expect(clock.nowMillis()).toBeGreaterThanOrEqual(REPLY_TIMEOUT_MILLIS);
    expect(fetchCount).toBeGreaterThan(1);
  });
});
