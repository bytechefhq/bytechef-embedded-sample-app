// Guards the app when it is exposed through a tunnel (or reached as host.docker.internal): a remote caller may only
// POST to the signed receivers, the Trigger API Playground's trigger events and the results and replies of the
// Build with Your Own Agent page. Everything else - the pages, the live event stream, the subscription and code
// playground routes that act as the demo user or with the platform API key - answers 404 unless the request comes
// from this machine.

import { type NextRequest, NextResponse } from "next/server";

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

const REMOTE_POST_PATHS = new Set([
  "/api/trigger-events",
  "/api/workflow-builder-agent/replies",
  "/api/workflow-builder-agent/results",
]);

function hostnameOf(host: string): string {
  return host.startsWith("[") ? host.slice(0, host.indexOf("]") + 1) : host.split(":")[0];
}

function isLocalRequest(request: NextRequest): boolean {
  const forwardedHost = request.headers.get("x-forwarded-host");

  if (forwardedHost && !LOCAL_HOSTNAMES.has(hostnameOf(forwardedHost.split(",")[0].trim()))) {
    return false;
  }

  const host = request.headers.get("host") || request.nextUrl.host;

  return LOCAL_HOSTNAMES.has(hostnameOf(host));
}

export function proxy(request: NextRequest): NextResponse {
  if (isLocalRequest(request)) {
    return NextResponse.next();
  }

  if (request.method === "POST" && REMOTE_POST_PATHS.has(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  return new NextResponse(null, { status: 404 });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
