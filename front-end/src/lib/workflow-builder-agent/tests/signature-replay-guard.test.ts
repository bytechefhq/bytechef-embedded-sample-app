import { beforeEach, describe, expect, it } from "vitest";

import { SIGNATURE_TOLERANCE_MILLIS } from "@/lib/trigger-api/signature";
import {
  countRememberedSignaturesForTests,
  MAX_REMEMBERED_SIGNATURES,
  rememberSignature,
  resetSignatureReplayGuardForTests,
} from "@/lib/workflow-builder-agent/signature-replay-guard";

const SIGNED_AT_MILLIS = 1_000_000;

function signatureHeader(signature: string, timestampMillis: number = SIGNED_AT_MILLIS): string {
  return `t=${timestampMillis},v1=${signature}`;
}

describe("signature replay guard", () => {
  beforeEach(() => {
    resetSignatureReplayGuardForTests();
  });

  it("acceptsASignatureOnceAndRejectsTheRepeat", () => {
    expect(rememberSignature(signatureHeader("aaa"), SIGNED_AT_MILLIS)).toBe(true);
    expect(rememberSignature(signatureHeader("aaa"), SIGNED_AT_MILLIS + 1000)).toBe(false);
    expect(rememberSignature(signatureHeader("bbb"), SIGNED_AT_MILLIS + 1000)).toBe(true);
  });

  it("treatsTheSameSignatureWithOtherSpacingAsARepeat", () => {
    expect(rememberSignature(signatureHeader("aaa"), SIGNED_AT_MILLIS)).toBe(true);
    expect(rememberSignature(`t=${SIGNED_AT_MILLIS}, v1=aaa`, SIGNED_AT_MILLIS)).toBe(false);
  });

  it("rejectsTheRepeatUntilTheToleranceWindowEnds", () => {
    rememberSignature(signatureHeader("aaa"), SIGNED_AT_MILLIS);

    expect(rememberSignature(signatureHeader("aaa"), SIGNED_AT_MILLIS + SIGNATURE_TOLERANCE_MILLIS)).toBe(false);
  });

  it("forgetsASignatureOnceItsTimestampIsOutsideTheToleranceWindow", () => {
    rememberSignature(signatureHeader("aaa"), SIGNED_AT_MILLIS);
    rememberSignature(signatureHeader("bbb", SIGNED_AT_MILLIS + 60_000), SIGNED_AT_MILLIS + 60_000);

    const afterTheFirstWindowMillis = SIGNED_AT_MILLIS + SIGNATURE_TOLERANCE_MILLIS + 1;

    rememberSignature(signatureHeader("ccc", SIGNED_AT_MILLIS + 61_000), afterTheFirstWindowMillis);

    expect(countRememberedSignaturesForTests()).toBe(2);
  });

  it("keepsAtMostTheBoundNumberOfSignatures", () => {
    for (let signatureIndex = 0; signatureIndex <= MAX_REMEMBERED_SIGNATURES; signatureIndex++) {
      rememberSignature(signatureHeader(`signature-${signatureIndex}`), SIGNED_AT_MILLIS);
    }

    expect(countRememberedSignaturesForTests()).toBe(MAX_REMEMBERED_SIGNATURES);
    expect(rememberSignature(signatureHeader(`signature-${MAX_REMEMBERED_SIGNATURES}`), SIGNED_AT_MILLIS)).toBe(false);
  });
});
