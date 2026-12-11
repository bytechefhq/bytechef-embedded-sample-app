// Reads the signing secret from the environment, forgiving the whitespace and quotes a copy-paste into .env.local often
// adds. A secret with a stray space would otherwise fail every delivery with "Signature does not match".
export function readSigningSecret(
  environmentVariableName: string = "BYTECHEF_TRIGGER_EVENTS_SIGNING_SECRET",
): string | null {
  const rawSecret = process.env[environmentVariableName];

  if (!rawSecret) {
    return null;
  }

  const secret = rawSecret.trim().replace(/^(["'])(.*)\1$/, "$2").trim();

  return secret || null;
}
