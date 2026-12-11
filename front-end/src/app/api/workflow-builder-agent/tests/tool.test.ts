import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/api/automation/forward", () => ({
  forwardToByteChef: vi.fn(async () => NextResponse.json([])),
}));

import { forwardToByteChef } from "@/app/api/automation/forward";
import { listGroupWorkflowsMemoised, resetGroupWorkflowsMemoForTests } from "@/app/api/workflow-builder-agent/tool";
import { GROUP_WORKFLOWS_CACHE_MILLIS } from "@/lib/workflow-builder-agent/constants";

const forwardMock = vi.mocked(forwardToByteChef);

describe("listGroupWorkflowsMemoised", () => {
  beforeEach(() => {
    resetGroupWorkflowsMemoForTests();
    forwardMock.mockReset();
    forwardMock.mockImplementation(async () => NextResponse.json([{ workflowUuid: "wf-1" }]));
  });

  it("makesOneListCallForConcurrentRequests", async () => {
    const answers = await Promise.all(Array.from({ length: 8 }, () => listGroupWorkflowsMemoised(() => 0)));

    expect(forwardMock).toHaveBeenCalledTimes(1);
    expect(answers.every((entry) => entry.answer === answers[0].answer)).toBe(true);
  });

  it("reusesTheAnswerUntilItExpires", async () => {
    let currentMillis = 0;

    await listGroupWorkflowsMemoised(() => currentMillis);

    currentMillis = GROUP_WORKFLOWS_CACHE_MILLIS - 1;

    await listGroupWorkflowsMemoised(() => currentMillis);

    expect(forwardMock).toHaveBeenCalledTimes(1);

    currentMillis = GROUP_WORKFLOWS_CACHE_MILLIS;

    await listGroupWorkflowsMemoised(() => currentMillis);

    expect(forwardMock).toHaveBeenCalledTimes(2);
  });

  it("doesNotKeepAFailedAnswer", async () => {
    forwardMock.mockResolvedValueOnce(NextResponse.json({ error: "down" }, { status: 502 }));

    const failed = await listGroupWorkflowsMemoised(() => 0);
    const recovered = await listGroupWorkflowsMemoised(() => 1);

    expect(failed.answer.status).toBe(502);
    expect(recovered.answer.status).toBe(200);
    expect(forwardMock).toHaveBeenCalledTimes(2);
  });
});
