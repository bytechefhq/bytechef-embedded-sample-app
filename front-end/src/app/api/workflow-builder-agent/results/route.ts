import { verifyTriggerEventSignature } from "@/lib/trigger-api/signature";
import { readSigningSecret } from "@/lib/trigger-api/signing-secret";
import { WORKFLOW_BUILDER_GROUP } from "@/lib/workflow-builder-agent/constants";
import { listResults, recordResult } from "@/lib/workflow-builder-agent/result-store";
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
