import { forwardToByteChef } from "@/app/api/automation/forward";
import { BYTECHEF_EXTERNAL_USER_ID } from "@/lib/config";
import { NextResponse } from "next/server";

export async function GET(request: Request): Promise<NextResponse> {
  const searchParams = new URL(request.url).searchParams;

  const componentName = searchParams.get("componentName");
  const componentVersion = searchParams.get("componentVersion");

  if (!componentName || !componentVersion) {
    return NextResponse.json({ error: "componentName and componentVersion are required" }, { status: 400 });
  }

  return forwardToByteChef(
    "GET",
    `/${encodeURIComponent(BYTECHEF_EXTERNAL_USER_ID)}/components/${encodeURIComponent(componentName)}/versions/${encodeURIComponent(componentVersion)}/triggers`
  );
}
