import { SIGNATURE_TOLERANCE_MILLIS } from "@/lib/trigger-api/signature";

export const MAX_REMEMBERED_SIGNATURES = 10_000;

const globalStore = globalThis as typeof globalThis & {
  __workflowBuilderAgentSeenSignatures?: Map<string, number>;
};

function getSeenSignatures(): Map<string, number> {
  if (!globalStore.__workflowBuilderAgentSeenSignatures) {
    globalStore.__workflowBuilderAgentSeenSignatures = new Map();
  }

  return globalStore.__workflowBuilderAgentSeenSignatures;
}

function dropExpiredSignatures(seenSignatures: Map<string, number>, nowMillis: number): void {
  for (const [signatureKey, expiresAtMillis] of seenSignatures) {
    if (expiresAtMillis < nowMillis) {
      seenSignatures.delete(signatureKey);
    }
  }
}

function dropOldestSignatures(seenSignatures: Map<string, number>): void {
  for (const signatureKey of seenSignatures.keys()) {
    if (seenSignatures.size < MAX_REMEMBERED_SIGNATURES) {
      return;
    }

    seenSignatures.delete(signatureKey);
  }
}

export function rememberSignature(timestamp: string, signature: string, nowMillis: number = Date.now()): boolean {
  const signatureKey = `${timestamp}.${signature}`;
  const seenSignatures = getSeenSignatures();

  dropExpiredSignatures(seenSignatures, nowMillis);

  if (seenSignatures.has(signatureKey)) {
    return false;
  }

  dropOldestSignatures(seenSignatures);

  seenSignatures.set(signatureKey, Number(timestamp) + SIGNATURE_TOLERANCE_MILLIS);

  return true;
}

export function countRememberedSignaturesForTests(): number {
  return getSeenSignatures().size;
}

export function resetSignatureReplayGuardForTests(): void {
  globalStore.__workflowBuilderAgentSeenSignatures = undefined;
}
