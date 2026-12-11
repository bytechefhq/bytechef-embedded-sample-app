import { REPLY_TIMEOUT_MILLIS } from "@/lib/workflow-builder-agent/constants";

export const POLL_INTERVAL_MILLIS = 2000;

export const NO_REPLY_MESSAGE = "No reply from the agent. Check its runs in ByteChef.";

export async function waitForReply(
  requestId: string,
  fetchReply: (requestId: string) => Promise<string | null>,
  nowMillis: () => number,
  sleep: (millis: number) => Promise<void>
): Promise<string> {
  const startedAtMillis = nowMillis();

  while (nowMillis() - startedAtMillis < REPLY_TIMEOUT_MILLIS) {
    const reply = await fetchReply(requestId);

    if (reply !== null) {
      return reply;
    }

    await sleep(POLL_INTERVAL_MILLIS);
  }

  return NO_REPLY_MESSAGE;
}
