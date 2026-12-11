import { verifyTriggerEventSignature } from "@/lib/trigger-api/signature";
import { readSigningSecret } from "@/lib/trigger-api/signing-secret";
import { rejectNonJsonContentType } from "@/lib/workflow-builder-agent/json-content-type";
import { recordReply, takeReply } from "@/lib/workflow-builder-agent/reply-store";
import { rememberSignature } from "@/lib/workflow-builder-agent/signature-replay-guard";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  const contentTypeRejection = rejectNonJsonContentType(request);

  if (contentTypeRejection) {
    return contentTypeRejection;
  }

  const rawBody = await request.text();
  const secret = readSigningSecret("WORKFLOW_BUILDER_AGENT_SIGNING_SECRET");

  if (!secret) {
    return NextResponse.json({ error: "Signing secret is not configured" }, { status: 503 });
  }

  const nowMillis = Date.now();
  const signatureHeader = request.headers.get("X-ByteChef-Signature");
  const signatureCheck = verifyTriggerEventSignature(rawBody, signatureHeader, secret, nowMillis);

  if (!signatureCheck.valid) {
    return NextResponse.json({ error: signatureCheck.reason }, { status: 401 });
  }

  if (!rememberSignature(signatureCheck.timestamp, signatureCheck.signature, nowMillis)) {
    return NextResponse.json({ error: "This request was already received" }, { status: 409 });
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
