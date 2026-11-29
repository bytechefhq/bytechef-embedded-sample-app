import { getToken } from "@/lib/api";
import { BACKEND_APP_BASE_URL, BYTECHEF_APP_BASE_URL, BYTECHEF_ENVIRONMENT } from "@/lib/config";
import { NextResponse } from "next/server";

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    const cause = (error as Error & { cause?: unknown }).cause;

    return cause instanceof Error ? `${error.message} (${cause.message})` : error.message;
  }

  return String(error);
}

export async function forwardToByteChef(method: string, path: string, body?: string): Promise<NextResponse> {
  let jwtToken: string;

  try {
    jwtToken = await getToken();
  } catch (error) {
    // Answer with the reason instead of an empty 500, so the page can tell the user the token back-end is down.
    return NextResponse.json(
      {
        error: `Could not get a connected-user token from ${BACKEND_APP_BASE_URL}: ${errorMessage(error)}. Is the sample back-end running?`,
      },
      { status: 502 }
    );
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${jwtToken}`,
    "X-Environment": BYTECHEF_ENVIRONMENT,
  };

  if (body) {
    headers["Content-Type"] = "application/json";
  }

  let response: Response;

  try {
    response = await fetch(`${BYTECHEF_APP_BASE_URL}/api/embedded/v1${path}`, {
      method,
      headers,
      body: body || undefined,
    });
  } catch (error) {
    return NextResponse.json(
      { error: `Could not reach ByteChef at ${BYTECHEF_APP_BASE_URL}: ${errorMessage(error)}` },
      { status: 502 }
    );
  }

  const responseBody = await response.text();
  const responseContentType = response.headers.get("content-type") ?? "application/json";

  return new NextResponse(responseBody || null, {
    status: response.status,
    headers: { "Content-Type": responseContentType },
  });
}
