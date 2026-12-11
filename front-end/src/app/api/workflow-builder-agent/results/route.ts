import { verifyTriggerEventSignature } from "@/lib/trigger-api/signature";
import { readSigningSecret } from "@/lib/trigger-api/signing-secret";
import { WORKFLOW_BUILDER_GROUP } from "@/lib/workflow-builder-agent/constants";
import { rejectNonJsonContentType } from "@/lib/workflow-builder-agent/json-content-type";
import { listResults, recordResult } from "@/lib/workflow-builder-agent/result-store";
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

  let payload: { group?: unknown; result?: unknown } | null;

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Body is not valid JSON" }, { status: 400 });
  }

  if (typeof payload?.group !== "string" || typeof payload?.result !== "string") {
    return NextResponse.json({ error: "group and result are required strings" }, { status: 400 });
  }

  if (payload.group !== WORKFLOW_BUILDER_GROUP) {
    return NextResponse.json({ error: `group must be ${WORKFLOW_BUILDER_GROUP}` }, { status: 400 });
  }

  recordResult({ group: payload.group, result: payload.result });

  return NextResponse.json({ ok: true });
}

export async function GET(): Promise<NextResponse> {
  return NextResponse.json(listResults(WORKFLOW_BUILDER_GROUP));
}
