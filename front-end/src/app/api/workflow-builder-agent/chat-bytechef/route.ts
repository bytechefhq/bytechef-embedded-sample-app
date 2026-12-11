import { forwardToByteChef } from "@/app/api/automation/forward";
import { getWorkflowBuilderAgentWorkflowUuid } from "@/lib/server-config";
import { rejectNonJsonContentType } from "@/lib/workflow-builder-agent/json-content-type";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AGENT_REFERENCE_NOT_FOUND_MESSAGE =
  "The agent reference was not found or is not enabled. " +
  "Check WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID and the environment.";

interface RecentMessageI {
  role: string;
  text: string;
}

function isRecentMessage(value: unknown): value is RecentMessageI {
  if (!value || typeof value !== "object") {
    return false;
  }

  const { role, text } = value as { role?: unknown; text?: unknown };

  return typeof role === "string" && typeof text === "string";
}

export async function POST(request: Request): Promise<NextResponse> {
  const contentTypeRejection = rejectNonJsonContentType(request);

  if (contentTypeRejection) {
    return contentTypeRejection;
  }

  const workflowUuid = getWorkflowBuilderAgentWorkflowUuid();

  if (!workflowUuid) {
    return NextResponse.json(
      { error: "Set WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID to the agent reference's workflow UUID." },
      { status: 503 }
    );
  }

  let payload: { message?: unknown; recentMessages?: unknown };

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Body is not valid JSON" }, { status: 400 });
  }

  const { message, recentMessages } = payload ?? {};

  if (
    typeof message !== "string" ||
    !message.trim() ||
    !Array.isArray(recentMessages) ||
    !recentMessages.every(isRecentMessage)
  ) {
    return NextResponse.json(
      { error: "message is a required string and recentMessages a list of {role, text}" },
      { status: 400 }
    );
  }

  const requestId = crypto.randomUUID();

  const startResponse = await forwardToByteChef(
    "POST",
    `/workflows/${workflowUuid}`,
    JSON.stringify({ message, recentMessages, requestId })
  );

  if (startResponse.status === 404) {
    const startResponseText = await startResponse.text();

    if (!startResponseText) {
      return NextResponse.json({ error: AGENT_REFERENCE_NOT_FOUND_MESSAGE }, { status: 404 });
    }

    return new NextResponse(startResponseText, { headers: startResponse.headers, status: 404 });
  }

  if (!startResponse.ok) {
    return startResponse;
  }

  return NextResponse.json({ requestId });
}
