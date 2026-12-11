import { beforeEach, describe, expect, it } from "vitest";

import { SIGNATURE_TOLERANCE_MILLIS } from "@/lib/trigger-api/signature";
import {
  countRememberedSignaturesForTests,
  MAX_REMEMBERED_SIGNATURES,
  rememberSignature,
  resetSignatureReplayGuardForTests,
} from "@/lib/workflow-builder-agent/signature-replay-guard";

const SIGNED_AT_MILLIS = 1_000_000;

function remember(signature: string, nowMillis: number, timestampMillis: number = SIGNED_AT_MILLIS): boolean {
  return rememberSignature(String(timestampMillis), signature, nowMillis);
}

describe("signature replay guard", () => {
  beforeEach(() => {
    resetSignatureReplayGuardForTests();
  });

  it("acceptsASignatureOnceAndRejectsTheRepeat", () => {
    expect(remember("aaa", SIGNED_AT_MILLIS)).toBe(true);
    expect(remember("aaa", SIGNED_AT_MILLIS + 1000)).toBe(false);
    expect(remember("bbb", SIGNED_AT_MILLIS + 1000)).toBe(true);
  });

  it("rejectsTheRepeatUntilTheToleranceWindowEnds", () => {
    remember("aaa", SIGNED_AT_MILLIS);

    expect(remember("aaa", SIGNED_AT_MILLIS + SIGNATURE_TOLERANCE_MILLIS)).toBe(false);
  });

  it("forgetsASignatureOnceItsTimestampIsOutsideTheToleranceWindow", () => {
    remember("aaa", SIGNED_AT_MILLIS);
    remember("bbb", SIGNED_AT_MILLIS + 60_000, SIGNED_AT_MILLIS + 60_000);

    const afterTheFirstWindowMillis = SIGNED_AT_MILLIS + SIGNATURE_TOLERANCE_MILLIS + 1;

    remember("ccc", afterTheFirstWindowMillis, SIGNED_AT_MILLIS + 61_000);

    expect(countRememberedSignaturesForTests()).toBe(2);
  });

  it("keepsAtMostTheBoundNumberOfSignatures", () => {
    for (let signatureIndex = 0; signatureIndex <= MAX_REMEMBERED_SIGNATURES; signatureIndex++) {
      remember(`signature-${signatureIndex}`, SIGNED_AT_MILLIS);
    }

    expect(countRememberedSignaturesForTests()).toBe(MAX_REMEMBERED_SIGNATURES);
    expect(remember(`signature-${MAX_REMEMBERED_SIGNATURES}`, SIGNED_AT_MILLIS)).toBe(false);
  });
});
