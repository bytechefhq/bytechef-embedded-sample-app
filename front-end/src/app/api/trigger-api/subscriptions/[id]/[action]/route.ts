import { forwardToByteChef } from "@/app/api/automation/forward";
import { BYTECHEF_EXTERNAL_USER_ID } from "@/lib/config";
import { NextResponse } from "next/server";

const ACTIONS = new Set(["disable", "enable"]);

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ action: string; id: string }> }
): Promise<NextResponse> {
  const { action, id } = await params;

  if (!ACTIONS.has(action)) {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  return forwardToByteChef(
    "POST",
    `/${encodeURIComponent(BYTECHEF_EXTERNAL_USER_ID)}/trigger-subscriptions/${encodeURIComponent(id)}/${action}`
  );
}
