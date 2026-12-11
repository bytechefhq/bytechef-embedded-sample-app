import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/api/automation/forward", () => ({
  forwardToByteChef: vi.fn(async () => NextResponse.json({})),
}));

import { forwardToByteChef } from "@/app/api/automation/forward";
import { GET as listReplies, POST as postReply } from "@/app/api/workflow-builder-agent/replies/route";
import { GET as listResultsRoute, POST as postResult } from "@/app/api/workflow-builder-agent/results/route";
import { GET as listWorkflows, POST as postWorkflowAction } from "@/app/api/workflow-builder-agent/workflows/route";
import { GET as listExecutions } from "@/app/api/workflow-builder-agent/workflows/[workflowUuid]/executions/route";
import { resetGroupWorkflowsMemoForTests } from "@/app/api/workflow-builder-agent/tool";
import { resetReplyStoreForTests } from "@/lib/workflow-builder-agent/reply-store";
import { resetResultStoreForTests } from "@/lib/workflow-builder-agent/result-store";
import { resetSignatureReplayGuardForTests } from "@/lib/workflow-builder-agent/signature-replay-guard";

const forwardMock = vi.mocked(forwardToByteChef);

const SECRET = "whsec_test";

function signedRequest(body: unknown, secret: string = SECRET, timestampMillis: number = Date.now()): Request {
  const rawBody = JSON.stringify(body);
  const signature = crypto.createHmac("sha256", secret).update(`${timestampMillis}.${rawBody}`).digest("hex");

  return new Request("http://localhost:3000/api/workflow-builder-agent", {
    body: rawBody,
    headers: { "Content-Type": "application/json", "X-ByteChef-Signature": `t=${timestampMillis},v1=${signature}` },
    method: "POST",
  });
}

function workflowActionRequest(body: unknown): Request {
  return new Request("http://localhost:3000/api/workflow-builder-agent/workflows", {
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
}

function forwardedToolBody(callIndex: number): { name: string; parameters: Record<string, unknown> } {
  return JSON.parse(forwardMock.mock.calls[callIndex][2] as string);
}

describe("workflow builder agent routes", () => {
  beforeEach(() => {
    process.env.WORKFLOW_BUILDER_AGENT_SIGNING_SECRET = SECRET;

    resetResultStoreForTests();
    resetReplyStoreForTests();
    resetSignatureReplayGuardForTests();
    resetGroupWorkflowsMemoForTests();
    forwardMock.mockReset();
    forwardMock.mockImplementation(async () => NextResponse.json({}));
  });

  it("storesASignedResult", async () => {
    const response = await postResult(signedRequest({ group: "workflow-builder-playground", result: "done" }));

    expect(response.status).toBe(200);

    const listed = await (await listResultsRoute()).json();

    expect(listed).toHaveLength(1);
    expect(listed[0].result).toBe("done");
  });

  it("rejectsAReplayedResultWithAJunkSignaturePartInFront", async () => {
    const signedResult = signedRequest({ group: "workflow-builder-playground", result: "done" });
    const replayedResult = signedResult.clone();

    expect((await postResult(signedResult)).status).toBe(200);

    replayedResult.headers.set(
      "X-ByteChef-Signature",
      `v1=junk,${signedResult.headers.get("X-ByteChef-Signature")}`
    );

    expect((await postResult(replayedResult)).status).toBe(409);
  });

  it("rejectsAReplayedReplyWithADuplicatedTimestampPart", async () => {
    const signedReply = signedRequest({ reply: "Built it.", requestId: "r1" });
    const replayedReply = signedReply.clone();

    expect((await postReply(signedReply)).status).toBe(200);

    replayedReply.headers.set("X-ByteChef-Signature", `t=1,${signedReply.headers.get("X-ByteChef-Signature")}`);

    expect((await postReply(replayedReply)).status).toBe(409);
  });

  it("rejectsAReplayedResult", async () => {
    const signedResult = signedRequest({ group: "workflow-builder-playground", result: "done" });
    const replayedResult = signedResult.clone();

    expect((await postResult(signedResult)).status).toBe(200);

    const response = await postResult(replayedResult);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "This request was already received" });
    expect(await (await listResultsRoute()).json()).toHaveLength(1);
  });

  it("rejectsAReplayedReply", async () => {
    const signedReply = signedRequest({ reply: "Built it.", requestId: "r1" });
    const replayedReply = signedReply.clone();

    expect((await postReply(signedReply)).status).toBe(200);

    const url = "http://localhost:3000/api/workflow-builder-agent/replies?requestId=r1";

    expect(await (await listReplies(new Request(url))).json()).toEqual({ reply: "Built it." });
    expect((await postReply(replayedReply)).status).toBe(409);
    expect(await (await listReplies(new Request(url))).json()).toEqual({ reply: null });
  });

  it("acceptsASignedRepeatOfTheSameResultWithANewTimestamp", async () => {
    const body = { group: "workflow-builder-playground", result: "done" };

    expect((await postResult(signedRequest(body, SECRET, Date.now() - 1000))).status).toBe(200);
    expect((await postResult(signedRequest(body))).status).toBe(200);
  });

  it("rejectsAResultThatIsNotJsonContent", async () => {
    const signedResult = signedRequest({ group: "workflow-builder-playground", result: "done" });

    signedResult.headers.set("Content-Type", "text/plain");

    const response = await postResult(signedResult);

    expect(response.status).toBe(415);
    expect(await (await listResultsRoute()).json()).toEqual([]);
  });

  it("rejectsAReplyThatIsNotJsonContent", async () => {
    const signedReply = signedRequest({ reply: "hi", requestId: "r1" });

    signedReply.headers.delete("Content-Type");

    expect((await postReply(signedReply)).status).toBe(415);
  });

  it("acceptsAJsonContentTypeWithACharset", async () => {
    const signedResult = signedRequest({ group: "workflow-builder-playground", result: "done" });

    signedResult.headers.set("Content-Type", "application/json; charset=utf-8");

    expect((await postResult(signedResult)).status).toBe(200);
  });

  it("rejectsAWorkflowActionThatIsNotJsonContent", async () => {
    const response = await postWorkflowAction(
      new Request("http://localhost:3000/api/workflow-builder-agent/workflows", {
        body: JSON.stringify({ action: "run", workflowUuid: "wf-1" }),
        headers: { "Content-Type": "text/plain" },
        method: "POST",
      })
    );

    expect(response.status).toBe(415);
    expect(await response.json()).toEqual({ error: "Content-Type must be application/json" });
    expect(forwardMock).not.toHaveBeenCalled();
  });

  it("rejectsAResultWithABadSignature", async () => {
    const response = await postResult(
      signedRequest({ group: "workflow-builder-playground", result: "done" }, "whsec_other")
    );

    expect(response.status).toBe(401);
    expect((await response.json()).error).toBe("Signature does not match");
    expect(await (await listResultsRoute()).json()).toEqual([]);
  });

  it("rejectsAStaleResult", async () => {
    const response = await postResult(
      signedRequest({ group: "workflow-builder-playground", result: "done" }, SECRET, Date.now() - 6 * 60 * 1000)
    );

    expect(response.status).toBe(401);
    expect(await (await listResultsRoute()).json()).toEqual([]);
  });

  it("answers503WithoutASigningSecret", async () => {
    delete process.env.WORKFLOW_BUILDER_AGENT_SIGNING_SECRET;

    const response = await postResult(signedRequest({ group: "workflow-builder-playground", result: "done" }));

    expect(response.status).toBe(503);
    expect(await (await listResultsRoute()).json()).toEqual([]);
  });

  it("rejectsAReplyWithABadSignature", async () => {
    const response = await postReply(signedRequest({ reply: "hi", requestId: "r1" }, "whsec_other"));

    expect(response.status).toBe(401);

    const replyResponse = await listReplies(new Request("http://localhost:3000/api/x?requestId=r1"));

    expect(await replyResponse.json()).toEqual({ reply: null });
  });

  it("returnsAReplyOnceByRequestId", async () => {
    const response = await postReply(signedRequest({ reply: "Built it.", requestId: "r1" }));

    expect(response.status).toBe(200);

    const url = "http://localhost:3000/api/workflow-builder-agent/replies?requestId=r1";

    expect(await (await listReplies(new Request(url))).json()).toEqual({ reply: "Built it." });
    expect(await (await listReplies(new Request(url))).json()).toEqual({ reply: null });
  });

  it("listsTheGroupsWorkflowsThroughTheListTool", async () => {
    await listWorkflows();

    expect(forwardMock).toHaveBeenCalledTimes(1);
    expect(forwardMock.mock.calls[0][0]).toBe("POST");
    expect(forwardMock.mock.calls[0][1]).toBe("/1234567890/tools");

    const body = forwardedToolBody(0);

    expect(body.name).toBe("CONNECTEDUSERWORKFLOW_LIST_WORKFLOWS");
    expect(body.parameters).toEqual({ group: "workflow-builder-playground", scope: "GROUP" });
  });

  it("sendsTheWorkflowTargetButNoScopeToAWorkflowAction", async () => {
    await postWorkflowAction(workflowActionRequest({ action: "run", workflowUuid: "wf-1" }));

    expect(forwardedToolBody(0).parameters).toEqual({
      finalStepType: "sampleApp/v1/sendResult",
      group: "workflow-builder-playground",
      workflowUuid: "wf-1",
    });
  });

  it("enablesWithTheConfirmationRoundTrip", async () => {
    forwardMock.mockResolvedValueOnce(
      NextResponse.json({
        confirmationToken: "tok",
        message: "Ask the user to confirm turning on Daily report. Do not call this tool again until the user has answered.",
        workflowUuid: "wf-1",
      })
    );
    forwardMock.mockResolvedValueOnce(
      NextResponse.json({ confirmationToken: null, message: "Daily report is on.", workflowUuid: "wf-1" })
    );

    const response = await postWorkflowAction(workflowActionRequest({ action: "enable", workflowUuid: "wf-1" }));

    expect(forwardMock).toHaveBeenCalledTimes(2);
    expect(forwardedToolBody(0).name).toBe("CONNECTEDUSERWORKFLOW_ENABLE_WORKFLOW");
    expect(forwardedToolBody(0).parameters.confirmationToken).toBeUndefined();
    expect(forwardedToolBody(1).parameters).toMatchObject({ confirmationToken: "tok", workflowUuid: "wf-1" });
    expect(await response.json()).toEqual({
      confirmationToken: null,
      message: "Daily report is on.",
      workflowUuid: "wf-1",
    });
  });

  it("makesOneCallToEnableAWorkflowThatIsAlreadyOn", async () => {
    forwardMock.mockResolvedValueOnce(
      NextResponse.json({ message: "Daily report is already on.", workflowUuid: "wf-1" })
    );

    const response = await postWorkflowAction(workflowActionRequest({ action: "enable", workflowUuid: "wf-1" }));

    expect(forwardMock).toHaveBeenCalledTimes(1);
    expect(await response.json()).toEqual({ message: "Daily report is already on.", workflowUuid: "wf-1" });
  });

  it("doesNotRetryAFirstCallThatErrors", async () => {
    forwardMock.mockResolvedValueOnce(
      NextResponse.json({ confirmationToken: "tok", error: "Not allowed" }, { status: 403 })
    );

    const response = await postWorkflowAction(workflowActionRequest({ action: "enable", workflowUuid: "wf-1" }));

    expect(forwardMock).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(403);
  });

  it("doesNotCallTwiceWithoutAConfirmationToken", async () => {
    forwardMock.mockResolvedValueOnce(NextResponse.json({ message: "Paused." }));

    const response = await postWorkflowAction(workflowActionRequest({ action: "disable", workflowUuid: "wf-1" }));

    expect(forwardMock).toHaveBeenCalledTimes(1);
    expect(forwardedToolBody(0).name).toBe("CONNECTEDUSERWORKFLOW_DISABLE_WORKFLOW");
    expect(await response.json()).toEqual({ message: "Paused." });
  });

  it("makesOneCallToDisableEvenWhenTheAnswerCarriesAToken", async () => {
    forwardMock.mockResolvedValueOnce(NextResponse.json({ confirmationToken: "tok", message: "Paused." }));

    const response = await postWorkflowAction(workflowActionRequest({ action: "disable", workflowUuid: "wf-1" }));

    expect(forwardMock).toHaveBeenCalledTimes(1);
    expect(await response.json()).toEqual({ confirmationToken: "tok", message: "Paused." });
  });

  it("rejectsAnUnknownWorkflowAction", async () => {
    const response = await postWorkflowAction(workflowActionRequest({ action: "explode", workflowUuid: "wf-1" }));

    expect(response.status).toBe(400);
    expect(forwardMock).not.toHaveBeenCalled();
  });

  it("rejectsAnActionThatIsAnInheritedObjectProperty", async () => {
    const response = await postWorkflowAction(workflowActionRequest({ action: "toString", workflowUuid: "wf-1" }));

    expect(response.status).toBe(400);
    expect(forwardMock).not.toHaveBeenCalled();
  });

  it("forwardsTheExecutionsPathForAWorkflowOfTheGroup", async () => {
    forwardMock.mockResolvedValueOnce(NextResponse.json([{ name: "Daily report", workflowUuid: "wf-1" }]));
    forwardMock.mockResolvedValueOnce(NextResponse.json([{ id: 1, status: "COMPLETED" }]));

    const response = await listExecutions(new Request("http://localhost:3000"), {
      params: Promise.resolve({ workflowUuid: "wf-1" }),
    });

    expect(forwardMock).toHaveBeenCalledTimes(2);
    expect(forwardedToolBody(0).name).toBe("CONNECTEDUSERWORKFLOW_LIST_WORKFLOWS");
    expect(forwardedToolBody(0).parameters).toMatchObject({ group: "workflow-builder-playground", scope: "GROUP" });
    expect(forwardMock).toHaveBeenLastCalledWith("GET", "/automation/workflows/wf-1/executions");
    expect(await response.json()).toEqual([{ id: 1, status: "COMPLETED" }]);
  });

  it("refreshesTheMemoisedListForAWorkflowCreatedAfterItWasFetched", async () => {
    forwardMock.mockResolvedValueOnce(NextResponse.json([{ name: "Daily report", workflowUuid: "wf-1" }]));
    forwardMock.mockResolvedValueOnce(NextResponse.json([{ id: 1 }]));

    await listExecutions(new Request("http://localhost:3000"), { params: Promise.resolve({ workflowUuid: "wf-1" }) });

    forwardMock.mockResolvedValueOnce(
      NextResponse.json([
        { name: "Daily report", workflowUuid: "wf-1" },
        { name: "New one", workflowUuid: "wf-2" },
      ])
    );
    forwardMock.mockResolvedValueOnce(NextResponse.json([{ id: 2 }]));

    const response = await listExecutions(new Request("http://localhost:3000"), {
      params: Promise.resolve({ workflowUuid: "wf-2" }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([{ id: 2 }]);
    expect(forwardMock).toHaveBeenCalledTimes(4);
    expect(forwardedToolBody(2).name).toBe("CONNECTEDUSERWORKFLOW_LIST_WORKFLOWS");
  });

  it("answers404WhenTheRefreshedListStillLacksTheWorkflow", async () => {
    forwardMock.mockResolvedValueOnce(NextResponse.json([{ name: "Daily report", workflowUuid: "wf-1" }]));
    forwardMock.mockResolvedValueOnce(NextResponse.json([{ id: 1 }]));

    await listExecutions(new Request("http://localhost:3000"), { params: Promise.resolve({ workflowUuid: "wf-1" }) });

    forwardMock.mockResolvedValueOnce(NextResponse.json([{ name: "Daily report", workflowUuid: "wf-1" }]));

    const response = await listExecutions(new Request("http://localhost:3000"), {
      params: Promise.resolve({ workflowUuid: "wf-other" }),
    });

    expect(response.status).toBe(404);
    expect(forwardMock).toHaveBeenCalledTimes(3);
  });

  it("answers404ForExecutionsOfAWorkflowOutsideTheGroup", async () => {
    forwardMock.mockResolvedValueOnce(NextResponse.json([{ name: "Daily report", workflowUuid: "wf-1" }]));

    const response = await listExecutions(new Request("http://localhost:3000"), {
      params: Promise.resolve({ workflowUuid: "wf-other" }),
    });

    expect(response.status).toBe(404);
    expect(forwardMock).toHaveBeenCalledTimes(1);
  });

  it("passesThroughAFailedListBeforeExecutions", async () => {
    forwardMock.mockResolvedValueOnce(NextResponse.json({ error: "down" }, { status: 502 }));

    const response = await listExecutions(new Request("http://localhost:3000"), {
      params: Promise.resolve({ workflowUuid: "wf-1" }),
    });

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "down" });
    expect(forwardMock).toHaveBeenCalledTimes(1);
  });

  it("rejectsAResultForAnotherGroup", async () => {
    const response = await postResult(signedRequest({ group: "other-group", result: "done" }));

    expect(response.status).toBe(400);
    expect(await (await listResultsRoute()).json()).toEqual([]);
  });

  it("rejectsASignedResultWhoseBodyIsNotAnObject", async () => {
    const response = await postResult(signedRequest(null));

    expect(response.status).toBe(400);
  });

  it("rejectsASignedReplyWhoseBodyIsNotAnObject", async () => {
    const response = await postReply(signedRequest(null));

    expect(response.status).toBe(400);
  });

  it("rejectsAWorkflowActionWhoseBodyIsNotAnObject", async () => {
    const response = await postWorkflowAction(workflowActionRequest(null));

    expect(response.status).toBe(400);
    expect(forwardMock).not.toHaveBeenCalled();
  });

  it("rejectsAWorkflowActionWhoseBodyIsNotJson", async () => {
    const response = await postWorkflowAction(
      new Request("http://localhost:3000/api/workflow-builder-agent/workflows", {
        body: "{",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      })
    );

    expect(response.status).toBe(400);
    expect(forwardMock).not.toHaveBeenCalled();
  });
});
