import { forwardToByteChef } from "@/app/api/automation/forward";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ workflowUuid: string }> }
): Promise<NextResponse> {
  const { workflowUuid } = await context.params;

  return forwardToByteChef("GET", `/automation/workflows/${encodeURIComponent(workflowUuid)}/executions`);
}
