import { describe, expect, it } from "vitest";

import { collectEarlierTurnConfirmationTokens } from "@/lib/workflow-builder-agent/confirmation-tokens";

function assistantMessage(parts: object[]) {
  return { id: crypto.randomUUID(), parts, role: "assistant" };
}

function toolPart(input: object, output: unknown) {
  return { input, output, state: "output-available", toolCallId: crypto.randomUUID(), type: "tool-X" };
}

function userMessage(text: string) {
  return { id: crypto.randomUUID(), parts: [{ text, type: "text" }], role: "user" };
}

describe("collectEarlierTurnConfirmationTokens", () => {
  it("collectsTokensFromToolOutputsBeforeTheLatestUserMessage", () => {
    const messages = [
      userMessage("Turn on Daily report"),
      assistantMessage([toolPart({ workflowUuid: "wf-1" }, { confirmationToken: "earlier" })]),
      userMessage("Yes"),
      assistantMessage([toolPart({ workflowUuid: "wf-1" }, { confirmationToken: "current" })]),
    ];

    expect(collectEarlierTurnConfirmationTokens(messages)).toEqual(new Set(["earlier"]));
  });

  it("ignoresTokensInToolInputsAndUserMessages", () => {
    const messages = [
      { confirmationToken: "from-user", id: "u1", parts: [{ text: "x", type: "text" }], role: "user" },
      assistantMessage([toolPart({ confirmationToken: "from-input" }, { confirmationToken: null })]),
      userMessage("Yes"),
    ];

    expect(collectEarlierTurnConfirmationTokens(messages).size).toBe(0);
  });

  it("findsNestedTokensInAnOutput", () => {
    const messages = [
      assistantMessage([toolPart({}, { result: [{ confirmationToken: "nested" }] })]),
      userMessage("Yes"),
    ];

    expect(collectEarlierTurnConfirmationTokens(messages)).toEqual(new Set(["nested"]));
  });

  it("returnsNoTokensWithoutAUserMessage", () => {
    const messages = [assistantMessage([toolPart({}, { confirmationToken: "orphan" })])];

    expect(collectEarlierTurnConfirmationTokens(messages).size).toBe(0);
  });

  it("toleratesMalformedMessages", () => {
    expect(collectEarlierTurnConfirmationTokens([null, 3, { role: "assistant" }, userMessage("Hi")]).size).toBe(0);
  });
});
