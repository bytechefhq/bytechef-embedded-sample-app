import { forwardToByteChef } from "@/app/api/automation/forward";
import { getWorkflowBuilderAgentWorkflowUuid } from "@/lib/server-config";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RecentMessageI {
  role: string;
  text: string;
}

export async function POST(request: Request): Promise<NextResponse> {
  const workflowUuid = getWorkflowBuilderAgentWorkflowUuid();

  if (!workflowUuid) {
    return NextResponse.json(
      { error: "Set WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID to the agent reference's workflow UUID." },
      { status: 503 }
    );
  }

  const { message, recentMessages }: { message: string; recentMessages: RecentMessageI[] } = await request.json();
  const requestId = crypto.randomUUID();

  const startResponse = await forwardToByteChef(
    "POST",
    `/workflows/${workflowUuid}`,
    JSON.stringify({ message, recentMessages, requestId })
  );

  if (!startResponse.ok) {
    return startResponse;
  }

  return NextResponse.json({ requestId });
}
