import { forwardToByteChef } from "@/app/api/automation/forward";
import { listGroupWorkflowsMemoised, refreshGroupWorkflows } from "@/app/api/workflow-builder-agent/tool";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function listsWorkflow(body: unknown, workflowUuid: string): boolean {
  return (
    Array.isArray(body) &&
    body.some(
      (workflow) =>
        workflow &&
        typeof workflow === "object" &&
        (workflow as { workflowUuid?: unknown }).workflowUuid === workflowUuid
    )
  );
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ workflowUuid: string }> }
): Promise<NextResponse> {
  const { workflowUuid } = await context.params;

  const memoisedList = await listGroupWorkflowsMemoised();

  let listAnswer = memoisedList.answer;

  if (
    memoisedList.memoised &&
    listAnswer.status >= 200 &&
    listAnswer.status < 300 &&
    !listsWorkflow(listAnswer.body, workflowUuid)
  ) {
    listAnswer = await refreshGroupWorkflows();
  }

  if (listAnswer.status < 200 || listAnswer.status >= 300) {
    return NextResponse.json(listAnswer.body, { status: listAnswer.status });
  }

  if (!listsWorkflow(listAnswer.body, workflowUuid)) {
    return NextResponse.json({ error: "No such workflow in this playground" }, { status: 404 });
  }

  return forwardToByteChef("GET", `/automation/workflows/${encodeURIComponent(workflowUuid)}/executions`);
}
