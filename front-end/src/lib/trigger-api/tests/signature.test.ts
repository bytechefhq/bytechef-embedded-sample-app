import crypto from "node:crypto";
import { describe, expect, it } from "vitest";

import { verifyTriggerEventSignature } from "@/lib/trigger-api/signature";

const SECRET = "whsec_test";
const NOW = 1_764_400_000_000;
const BODY = JSON.stringify({ id: "delivery-1", type: "trigger.event" });

function sign(body: string, secret: string, timestamp: number): string {
  const signature = crypto.createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");

  return `t=${timestamp},v1=${signature}`;
}

describe("verifyTriggerEventSignature", () => {
  it("acceptsAValidSignature", () => {
    expect(verifyTriggerEventSignature(BODY, sign(BODY, SECRET, NOW), SECRET, NOW)).toMatchObject({ valid: true });
  });

  it("rejectsATamperedBody", () => {
    expect(verifyTriggerEventSignature(`${BODY} `, sign(BODY, SECRET, NOW), SECRET, NOW)).toEqual({
      reason: "Signature does not match",
      valid: false,
    });
  });

  it("rejectsAWrongSecret", () => {
    expect(verifyTriggerEventSignature(BODY, sign(BODY, "whsec_other", NOW), SECRET, NOW)).toEqual({
      reason: "Signature does not match",
      valid: false,
    });
  });

  it("rejectsAStaleTimestamp", () => {
    const staleTimestamp = NOW - 300_001;

    expect(verifyTriggerEventSignature(BODY, sign(BODY, SECRET, staleTimestamp), SECRET, NOW)).toEqual({
      reason: "Timestamp is outside the 5 minute tolerance",
      valid: false,
    });
  });

  it("rejectsAMissingHeader", () => {
    expect(verifyTriggerEventSignature(BODY, null, SECRET, NOW)).toEqual({
      reason: "Missing X-ByteChef-Signature header",
      valid: false,
    });
  });

  it.each(["t=abc,v1=00", "t=123", "v1=00"])("rejectsAMalformedHeader %s", (signatureHeader) => {
    expect(verifyTriggerEventSignature(BODY, signatureHeader, SECRET, NOW)).toEqual({
      reason: "Malformed X-ByteChef-Signature header",
      valid: false,
    });
  });

  it("rejectsASignatureOfTheWrongLengthWithoutThrowing", () => {
    expect(verifyTriggerEventSignature(BODY, `t=${NOW},v1=abcd`, SECRET, NOW)).toEqual({
      reason: "Signature does not match",
      valid: false,
    });
  });

  it("ignoresAHeaderPartWithoutEquals", () => {
    expect(verifyTriggerEventSignature(BODY, `${sign(BODY, SECRET, NOW)},v1x`, SECRET, NOW)).toMatchObject({ valid: true });
  });
});
