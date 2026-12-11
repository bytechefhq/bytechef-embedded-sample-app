import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const forwardMock = vi.hoisted(() => vi.fn());

vi.mock("@/app/api/automation/forward", () => ({ forwardToByteChef: forwardMock }));
vi.mock("server-only", () => ({}));

import { POST } from "@/app/api/workflow-builder-agent/chat-bytechef/route";

const CHAT_BYTECHEF_URL = "http://localhost/api/workflow-builder-agent/chat-bytechef";

function postRequest(body: string, contentType: string = "application/json"): Request {
  return new Request(CHAT_BYTECHEF_URL, { body, headers: { "Content-Type": contentType }, method: "POST" });
}

function chatRequest(): Request {
  return postRequest(
    JSON.stringify({
      message: "Build a daily report",
      recentMessages: [{ role: "user", text: "Hi" }],
    })
  );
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

  it("rejectsABodyThatIsNotJson", async () => {
    vi.stubEnv("WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID", "agent-uuid");

    const response = await POST(
      postRequest("{")
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Body is not valid JSON" });
    expect(forwardMock).not.toHaveBeenCalled();
  });

  it("rejectsABodyWithoutAMessage", async () => {
    vi.stubEnv("WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID", "agent-uuid");

    const response = await POST(
      postRequest(JSON.stringify({ recentMessages: [] }))
    );

    expect(response.status).toBe(400);
    expect(forwardMock).not.toHaveBeenCalled();
  });

  it("rejectsMalformedRecentMessages", async () => {
    vi.stubEnv("WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID", "agent-uuid");

    const response = await POST(
      postRequest(JSON.stringify({ message: "Hi", recentMessages: [{ role: "user" }] }))
    );

    expect(response.status).toBe(400);
    expect(forwardMock).not.toHaveBeenCalled();
  });

  it("rejectsANullBody", async () => {
    vi.stubEnv("WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID", "agent-uuid");

    const response = await POST(
      postRequest("null")
    );

    expect(response.status).toBe(400);
    expect(forwardMock).not.toHaveBeenCalled();
  });

  it("passesThroughAFailedStart", async () => {
    vi.stubEnv("WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID", "agent-uuid");
    forwardMock.mockResolvedValue(NextResponse.json({ error: "down" }, { status: 502 }));

    const response = await POST(chatRequest());

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "down" });
  });

  it("explainsAnEmpty404OnStart", async () => {
    vi.stubEnv("WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID", "agent-uuid");
    forwardMock.mockResolvedValue(new NextResponse(null, { status: 404 }));

    const response = await POST(chatRequest());

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error:
        "The agent reference was not found or is not enabled. " +
        "Check WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID and the environment.",
    });
  });

  it("passesThroughA404WithABody", async () => {
    vi.stubEnv("WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID", "agent-uuid");
    forwardMock.mockResolvedValue(NextResponse.json({ detail: "No request trigger" }, { status: 404 }));

    const response = await POST(chatRequest());

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ detail: "No request trigger" });
  });

  it("rejectsABodyThatIsNotJsonContent", async () => {
    vi.stubEnv("WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID", "agent-uuid");

    const response = await POST(postRequest(JSON.stringify({ message: "Hi", recentMessages: [] }), "text/plain"));

    expect(response.status).toBe(415);
    expect(forwardMock).not.toHaveBeenCalled();
  });
});
