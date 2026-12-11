import { callWorkflowTool, listGroupWorkflows } from "@/app/api/workflow-builder-agent/tool";
import { rejectNonJsonContentType } from "@/lib/workflow-builder-agent/json-content-type";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const ACTION_TOOL_NAMES: Record<string, string> = {
  delete: "CONNECTEDUSERWORKFLOW_DELETE_WORKFLOW",
  disable: "CONNECTEDUSERWORKFLOW_DISABLE_WORKFLOW",
  enable: "CONNECTEDUSERWORKFLOW_ENABLE_WORKFLOW",
  run: "CONNECTEDUSERWORKFLOW_RUN_WORKFLOW_NOW",
};

const CONFIRMED_ACTIONS = new Set(["CONNECTEDUSERWORKFLOW_DELETE_WORKFLOW", "CONNECTEDUSERWORKFLOW_ENABLE_WORKFLOW"]);

function readConfirmationToken(body: unknown): string | null {
  if (body && typeof body === "object" && "confirmationToken" in body) {
    const confirmationToken = (body as { confirmationToken: unknown }).confirmationToken;

    return typeof confirmationToken === "string" && confirmationToken ? confirmationToken : null;
  }

  return null;
}

async function callWithConfirmationRoundTrip(
  toolName: string,
  workflowUuid: string
): Promise<{ body: unknown; status: number }> {
  const firstAnswer = await callWorkflowTool(toolName, { workflowUuid });

  if (!CONFIRMED_ACTIONS.has(toolName) || firstAnswer.status < 200 || firstAnswer.status >= 300) {
    return firstAnswer;
  }

  const confirmationToken = readConfirmationToken(firstAnswer.body);

  if (!confirmationToken) {
    return firstAnswer;
  }

  return callWorkflowTool(toolName, { confirmationToken, workflowUuid });
}

export async function GET(): Promise<NextResponse> {
  const answer = await listGroupWorkflows();

  return NextResponse.json(answer.body, { status: answer.status });
}

export async function POST(request: Request): Promise<NextResponse> {
  const contentTypeRejection = rejectNonJsonContentType(request);

  if (contentTypeRejection) {
    return contentTypeRejection;
  }

  let payload: { action?: unknown; workflowUuid?: unknown } | null;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Body is not valid JSON" }, { status: 400 });
  }

  const toolName =
    typeof payload?.action === "string" && Object.hasOwn(ACTION_TOOL_NAMES, payload.action)
      ? ACTION_TOOL_NAMES[payload.action]
      : undefined;

  if (!toolName || typeof payload?.workflowUuid !== "string" || !payload.workflowUuid) {
    return NextResponse.json(
      { error: "action (enable, disable, delete, run) and workflowUuid are required" },
      { status: 400 }
    );
  }

  const answer = await callWithConfirmationRoundTrip(toolName, payload.workflowUuid);

  return NextResponse.json(answer.body, { status: answer.status });
}
