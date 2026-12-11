const CONFIRMATION_TOKEN_KEY = "confirmationToken";

function hasRole(message: unknown, role: string): boolean {
  return Boolean(message) && typeof message === "object" && (message as { role?: unknown }).role === role;
}

function collectConfirmationTokens(value: unknown, confirmationTokens: Set<string>): void {
  if (Array.isArray(value)) {
    for (const item of value) {
      collectConfirmationTokens(item, confirmationTokens);
    }

    return;
  }

  if (!value || typeof value !== "object") {
    return;
  }

  for (const [key, nestedValue] of Object.entries(value)) {
    if (key === CONFIRMATION_TOKEN_KEY && typeof nestedValue === "string" && nestedValue) {
      confirmationTokens.add(nestedValue);
    } else {
      collectConfirmationTokens(nestedValue, confirmationTokens);
    }
  }
}

function collectToolOutputs(message: unknown): unknown[] {
  const parts = (message as { parts?: unknown }).parts;

  if (!Array.isArray(parts)) {
    return [];
  }

  return parts
    .filter((part) => Boolean(part) && typeof part === "object" && "output" in part)
    .map((part) => (part as { output: unknown }).output);
}

export function collectEarlierTurnConfirmationTokens(messages: unknown[]): Set<string> {
  const confirmationTokens = new Set<string>();
  const latestUserMessageIndex = messages.findLastIndex((message) => hasRole(message, "user"));

  for (const message of messages.slice(0, Math.max(latestUserMessageIndex, 0))) {
    if (hasRole(message, "assistant")) {
      collectConfirmationTokens(collectToolOutputs(message), confirmationTokens);
    }
  }

  return confirmationTokens;
}
