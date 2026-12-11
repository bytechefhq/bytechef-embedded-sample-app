import { NextResponse } from "next/server";

const JSON_MEDIA_TYPE = "application/json";

export function rejectNonJsonContentType(request: Request): NextResponse | null {
  const contentType = request.headers.get("content-type") || "";
  const mediaType = contentType.split(";")[0].trim().toLowerCase();

  if (mediaType === JSON_MEDIA_TYPE) {
    return null;
  }

  return NextResponse.json({ error: `Content-Type must be ${JSON_MEDIA_TYPE}` }, { status: 415 });
}
