// Receiver for ByteChef trigger events. Paste "<public URL of this app>/api/trigger-events" into
// Settings > Trigger Events in ByteChef. Every delivery is verified against BYTECHEF_TRIGGER_EVENTS_SIGNING_SECRET
// before anything in its body is trusted.

import { clearDeliveries, recordDelivery } from "@/lib/trigger-api/delivery-store";
import { verifyTriggerEventSignature } from "@/lib/trigger-api/signature";
import { readSigningSecret } from "@/lib/trigger-api/signing-secret";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseBody(rawBody: string): unknown {
  try {
    return JSON.parse(rawBody);
  } catch {
    return rawBody;
  }
}

export async function POST(request: Request): Promise<Response> {
  // Read the raw body once: the signature covers the exact bytes ByteChef sent, not a re-serialized JSON.
  const rawBody = await request.text();

  const deliveryId = request.headers.get("X-ByteChef-Delivery");
  const eventType = request.headers.get("X-ByteChef-Event");
  const receivedAt = new Date().toISOString();
  const secret = readSigningSecret();

  if (!secret) {
    recordDelivery({
      body: parseBody(rawBody),
      deliveryId,
      eventType,
      receivedAt,
      rejectionReason: "Signing secret is not configured",
      verified: false,
    });

    return new Response(null, { status: 503 });
  }

  const signatureCheck = verifyTriggerEventSignature(rawBody, request.headers.get("X-ByteChef-Signature"), secret);

  if (!signatureCheck.valid) {
    recordDelivery({
      body: parseBody(rawBody),
      deliveryId,
      eventType,
      receivedAt,
      rejectionReason: signatureCheck.reason,
      verified: false,
    });

    return new Response(null, { status: 401 });
  }

  // A retried delivery is acknowledged again but not stored twice. Answer quickly: ByteChef treats a slow or non-2xx
  // response as a failed attempt and retries.
  recordDelivery({ body: parseBody(rawBody), deliveryId, eventType, receivedAt, rejectionReason: null, verified: true });

  return new Response(null, { status: 204 });
}

export async function DELETE(): Promise<Response> {
  clearDeliveries();

  return new Response(null, { status: 204 });
}
