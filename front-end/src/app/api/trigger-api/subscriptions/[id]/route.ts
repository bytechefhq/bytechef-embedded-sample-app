import { forwardToByteChef } from "@/app/api/automation/forward";
import { BYTECHEF_EXTERNAL_USER_ID } from "@/lib/config";
import { NextResponse } from "next/server";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await params;

  return forwardToByteChef(
    "DELETE",
    `/${encodeURIComponent(BYTECHEF_EXTERNAL_USER_ID)}/trigger-subscriptions/${encodeURIComponent(id)}`
  );
}
