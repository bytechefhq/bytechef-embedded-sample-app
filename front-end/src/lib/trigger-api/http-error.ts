// Turns a failed response into a message worth showing: the body's "error" field, the pretty-printed JSON body, the
// plain text body, or the HTTP status when the body is empty.
export function formatHttpError(status: number, statusText: string, bodyText: string): string {
  const trimmedBody = bodyText.trim();

  if (!trimmedBody) {
    return statusText ? `HTTP ${status} ${statusText}` : `HTTP ${status}`;
  }

  try {
    const parsedBody = JSON.parse(trimmedBody);

    if (parsedBody && typeof parsedBody === "object" && typeof parsedBody.error === "string") {
      return parsedBody.error;
    }

    return JSON.stringify(parsedBody, null, 2);
  } catch {
    return trimmedBody;
  }
}

export async function readHttpError(response: Response): Promise<string> {
  return formatHttpError(response.status, response.statusText, await response.text());
}
