// Verifies the X-ByteChef-Signature header of a trigger event delivery. Copy this file into your own backend: it has
// no dependencies beyond node:crypto.
//
// The signature is the lowercase hex HMAC-SHA256 of "<t>.<raw body>", keyed with the whole signing secret (including
// the "whsec_" prefix). Always verify the raw body, before parsing the JSON.

import crypto from "node:crypto";

export const SIGNATURE_TOLERANCE_MILLIS = 5 * 60 * 1000;

export type SignatureCheckResultType = { signature: string; timestamp: string; valid: true } | { reason: string; valid: false };

export function verifyTriggerEventSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
  nowMillis: number = Date.now()
): SignatureCheckResultType {
  if (!signatureHeader) {
    return { reason: "Missing X-ByteChef-Signature header", valid: false };
  }

  const headerParts = new Map<string, string>();

  for (const part of signatureHeader.split(",")) {
    const separatorIndex = part.indexOf("=");

    // Skip anything that is not a key=value pair instead of guessing a key for it.
    if (separatorIndex > 0) {
      headerParts.set(part.slice(0, separatorIndex).trim(), part.slice(separatorIndex + 1).trim());
    }
  }

  const timestamp = headerParts.get("t");
  const signature = headerParts.get("v1");

  if (!timestamp || !signature || !/^\d+$/.test(timestamp)) {
    return { reason: "Malformed X-ByteChef-Signature header", valid: false };
  }

  // Check the delivery-attempt time from the header, never the body's "timestamp" field: a retried event keeps its
  // original creation time and would fail any sensible tolerance.
  if (Math.abs(nowMillis - Number(timestamp)) > SIGNATURE_TOLERANCE_MILLIS) {
    return { reason: "Timestamp is outside the 5 minute tolerance", valid: false };
  }

  const expectedSignature = crypto.createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");

  const expectedBuffer = Buffer.from(expectedSignature, "utf8");
  const receivedBuffer = Buffer.from(signature, "utf8");

  // timingSafeEqual throws on buffers of different lengths, so compare the lengths first.
  if (expectedBuffer.length !== receivedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)) {
    return { reason: "Signature does not match", valid: false };
  }

  return { signature, timestamp, valid: true };
}
