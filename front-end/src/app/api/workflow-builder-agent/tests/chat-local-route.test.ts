import { beforeEach, describe, expect, it, vi } from "vitest";

const buildWorkflowToolsMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/chat-model", () => ({ getChatModel: vi.fn() }));
vi.mock("@/lib/workflow-builder-agent/build-workflow-tools", () => ({ buildWorkflowTools: buildWorkflowToolsMock }));

import { POST } from "@/app/api/workflow-builder-agent/chat-local/route";

function chatRequest(body: string): Request {
  return new Request("http://localhost/api/workflow-builder-agent/chat-local", { body, method: "POST" });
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
});
