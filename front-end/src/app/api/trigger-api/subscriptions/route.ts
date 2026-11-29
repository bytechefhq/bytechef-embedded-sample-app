import { forwardToByteChef } from "@/app/api/automation/forward";
import { BYTECHEF_EXTERNAL_USER_ID } from "@/lib/config";
import { NextResponse } from "next/server";

const USER_PATH = `/${encodeURIComponent(BYTECHEF_EXTERNAL_USER_ID)}`;

export async function GET(): Promise<NextResponse> {
  return forwardToByteChef("GET", `${USER_PATH}/trigger-subscriptions`);
}

interface SubscribeRequestI {
  componentName: string;
  componentVersion: number;
  externalId?: string;
  input: Record<string, unknown>;
  name?: string;
  triggerName: string;
}

export async function POST(request: Request): Promise<NextResponse> {
  const { componentName, componentVersion, externalId, input, name, triggerName }: SubscribeRequestI =
    await request.json();

  // No webhookUrl: the playground calls with the connected user's JWT, and only API-key callers may set one. Events
  // go to the environment webhook URL from Settings > Trigger Events.
  return forwardToByteChef(
    "POST",
    `${USER_PATH}/components/${encodeURIComponent(componentName)}/versions/${encodeURIComponent(String(componentVersion))}/triggers/${encodeURIComponent(triggerName)}/subscriptions`,
    JSON.stringify({ externalId, input, name })
  );
}
