import { beforeEach, describe, expect, it, vi } from "vitest";

const buildWorkflowToolsMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/chat-model", () => ({ getChatModel: vi.fn() }));
vi.mock("@/lib/workflow-builder-agent/build-workflow-tools", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/workflow-builder-agent/build-workflow-tools")>()),
  buildWorkflowTools: buildWorkflowToolsMock,
}));

import { POST } from "@/app/api/workflow-builder-agent/chat-local/route";
import { WorkflowToolsUnavailableError } from "@/lib/workflow-builder-agent/build-workflow-tools";

function toolOutputPart(toolCallId: string, confirmationToken: string) {
  return { input: {}, output: { confirmationToken }, state: "output-available", toolCallId, type: "tool-X" };
}

function chatRequest(body: string, contentType: string = "application/json"): Request {
  return new Request("http://localhost/api/workflow-builder-agent/chat-local", {
    body,
    headers: { "Content-Type": contentType },
    method: "POST",
  });
}

describe("chat-local route", () => {
  beforeEach(() => {
    buildWorkflowToolsMock.mockReset();
  });

  it("rejectsABodyThatIsNotJson", async () => {
    const response = await POST(chatRequest("{"));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Body is not valid JSON" });
    expect(buildWorkflowToolsMock).not.toHaveBeenCalled();
  });

  it("rejectsABodyWithoutMessages", async () => {
    const response = await POST(chatRequest(JSON.stringify({ tools: {} })));

    expect(response.status).toBe(400);
    expect(buildWorkflowToolsMock).not.toHaveBeenCalled();
  });

  it("rejectsANullBody", async () => {
    const response = await POST(chatRequest("null"));

    expect(response.status).toBe(400);
    expect(buildWorkflowToolsMock).not.toHaveBeenCalled();
  });

  it("rejectsABodyThatIsNotJsonContent", async () => {
    const response = await POST(chatRequest(JSON.stringify({ messages: [] }), "text/plain;charset=UTF-8"));

    expect(response.status).toBe(415);
    expect(buildWorkflowToolsMock).not.toHaveBeenCalled();
  });

  it("answers502WithTheReasonWhenTheToolsCannotBeListed", async () => {
    buildWorkflowToolsMock.mockRejectedValue(
      new WorkflowToolsUnavailableError("ByteChef answered 500 when listing the workflow tools.")
    );

    const response = await POST(chatRequest(JSON.stringify({ messages: [] })));

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "ByteChef answered 500 when listing the workflow tools." });
  });

  it("passesTheEarlierTurnConfirmationTokensToTheTools", async () => {
    buildWorkflowToolsMock.mockRejectedValue(new WorkflowToolsUnavailableError("stop here"));

    const messages = [
      { id: "u1", parts: [{ text: "Turn on Daily report", type: "text" }], role: "user" },
      {
        id: "a1",
        parts: [toolOutputPart("c1", "earlier")],
        role: "assistant",
      },
      { id: "u2", parts: [{ text: "Yes", type: "text" }], role: "user" },
      {
        id: "a2",
        parts: [toolOutputPart("c2", "current")],
        role: "assistant",
      },
    ];

    await POST(chatRequest(JSON.stringify({ messages })));

    const [, options] = buildWorkflowToolsMock.mock.calls[0];

    expect(options.confirmationTokens).toEqual(new Set(["earlier"]));
    expect(options.requestSignal).toBeInstanceOf(AbortSignal);
  });
});
