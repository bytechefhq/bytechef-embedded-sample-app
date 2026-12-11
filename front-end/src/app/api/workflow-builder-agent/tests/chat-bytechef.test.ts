import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const forwardMock = vi.hoisted(() => vi.fn());

vi.mock("@/app/api/automation/forward", () => ({ forwardToByteChef: forwardMock }));
vi.mock("server-only", () => ({}));

import { POST } from "@/app/api/workflow-builder-agent/chat-bytechef/route";

function chatRequest(): Request {
  return new Request("http://localhost/api/workflow-builder-agent/chat-bytechef", {
    body: JSON.stringify({
      message: "Build a daily report",
      recentMessages: [{ role: "user", text: "Hi" }],
    }),
    method: "POST",
  });
}

describe("chat-bytechef route", () => {
  beforeEach(() => {
    forwardMock.mockReset();
    forwardMock.mockResolvedValue(NextResponse.json({}, { status: 200 }));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("startsTheAgentReferenceWithTheRequestId", async () => {
    vi.stubEnv("WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID", "agent-uuid");

    const response = await POST(chatRequest());
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(typeof payload.requestId).toBe("string");
    expect(forwardMock).toHaveBeenCalledTimes(1);

    const [method, path, body] = forwardMock.mock.calls[0];

    expect(method).toBe("POST");
    expect(path).toBe("/workflows/agent-uuid");
    expect(JSON.parse(body)).toEqual({
      message: "Build a daily report",
      recentMessages: [{ role: "user", text: "Hi" }],
      requestId: payload.requestId,
    });
  });

  it("answers503WithoutTheAgentWorkflowUuid", async () => {
    vi.stubEnv("WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID", "");

    const response = await POST(chatRequest());

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "Set WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID to the agent reference's workflow UUID.",
    });
    expect(forwardMock).not.toHaveBeenCalled();
  });

  it("passesThroughAFailedStart", async () => {
    vi.stubEnv("WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID", "agent-uuid");
    forwardMock.mockResolvedValue(NextResponse.json({ error: "down" }, { status: 502 }));

    const response = await POST(chatRequest());

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "down" });
  });
});
