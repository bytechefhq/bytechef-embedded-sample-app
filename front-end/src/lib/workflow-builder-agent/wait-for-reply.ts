import { REPLY_TIMEOUT_MILLIS } from "@/lib/workflow-builder-agent/constants";

export const POLL_INTERVAL_MILLIS = 2000;

export const MAX_CONSECUTIVE_POLL_FAILURES = 5;

export const NO_REPLY_MESSAGE = "No reply from the agent. Check its runs in ByteChef.";

export async function waitForReply(
  requestId: string,
  fetchReply: (requestId: string) => Promise<string | null>,
  nowMillis: () => number,
  sleep: (millis: number) => Promise<void>,
  signal?: AbortSignal
): Promise<string> {
  const startedAtMillis = nowMillis();

  let consecutiveFailures = 0;

  while (nowMillis() - startedAtMillis < REPLY_TIMEOUT_MILLIS) {
    signal?.throwIfAborted();

    try {
      const reply = await fetchReply(requestId);

      consecutiveFailures = 0;

      if (reply !== null) {
        return reply;
      }
    } catch (error) {
      if (signal?.aborted) {
        throw error;
      }

      consecutiveFailures += 1;

      if (consecutiveFailures >= MAX_CONSECUTIVE_POLL_FAILURES) {
        throw error;
      }

      console.warn("Polling for the agent reply failed, trying again:", error);
    }

    await sleep(POLL_INTERVAL_MILLIS);
  }

  return NO_REPLY_MESSAGE;
}
