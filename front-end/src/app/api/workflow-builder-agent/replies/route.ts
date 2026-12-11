import { verifyTriggerEventSignature } from "@/lib/trigger-api/signature";
import { readSigningSecret } from "@/lib/trigger-api/signing-secret";
import { recordReply, takeReply } from "@/lib/workflow-builder-agent/reply-store";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  const rawBody = await request.text();
  const secret = readSigningSecret("WORKFLOW_BUILDER_AGENT_SIGNING_SECRET");

  if (!secret) {
    return NextResponse.json({ error: "Signing secret is not configured" }, { status: 503 });
  }

  const signatureCheck = verifyTriggerEventSignature(rawBody, request.headers.get("X-ByteChef-Signature"), secret);

  if (!signatureCheck.valid) {
    return NextResponse.json({ error: signatureCheck.reason }, { status: 401 });
  }

  let payload: { reply?: unknown; requestId?: unknown } | null;

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Body is not valid JSON" }, { status: 400 });
  }

  if (typeof payload?.requestId !== "string" || typeof payload?.reply !== "string") {
    return NextResponse.json({ error: "requestId and reply are required strings" }, { status: 400 });
  }

  recordReply(payload.requestId, payload.reply);

  return NextResponse.json({ ok: true });
}

export async function GET(request: Request): Promise<NextResponse> {
  const requestId = new URL(request.url).searchParams.get("requestId");

  if (!requestId) {
    return NextResponse.json({ error: "requestId is required" }, { status: 400 });
  }

  return NextResponse.json({ reply: takeReply(requestId) });
}
