import { hasVerifiedDelivery } from "@/lib/trigger-api/delivery-store";
import { readSigningSecret } from "@/lib/trigger-api/signing-secret";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Reports whether the playground can receive events. Never returns the secret itself.
export async function GET(): Promise<NextResponse> {
  return NextResponse.json({
    signingSecretConfigured: readSigningSecret() !== null,
    webhookReachable: hasVerifiedDelivery(),
  });
}
