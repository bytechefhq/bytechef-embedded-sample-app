import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { proxy } from "@/proxy";

function request(method: string, url: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(url, { headers, method });
}

function isBlocked(response: Response): boolean {
  return response.status === 404;
}

describe("proxy", () => {
  it("letsLocalRequestsThrough", () => {
    expect(isBlocked(proxy(request("GET", "http://localhost:3000/api/trigger-events/stream")))).toBe(false);
    expect(isBlocked(proxy(request("POST", "http://127.0.0.1:3000/api/code-playground/deploy")))).toBe(false);
  });

  it("letsTheReceiverThroughFromATunnel", () => {
    expect(isBlocked(proxy(request("POST", "https://demo.trycloudflare.com/api/trigger-events")))).toBe(false);
  });

  it("blocksEverythingElseFromATunnel", () => {
    expect(isBlocked(proxy(request("GET", "https://demo.trycloudflare.com/api/trigger-events/stream")))).toBe(true);
    expect(isBlocked(proxy(request("DELETE", "https://demo.trycloudflare.com/api/trigger-events")))).toBe(true);
    expect(isBlocked(proxy(request("POST", "https://demo.trycloudflare.com/api/code-playground/deploy")))).toBe(true);
    expect(isBlocked(proxy(request("GET", "https://demo.trycloudflare.com/trigger-api")))).toBe(true);
  });

  it("treatsAForwardedHostAsRemote", () => {
    const forwarded = request("GET", "http://localhost:3000/api/trigger-api/subscriptions", {
      "x-forwarded-host": "demo.ngrok.app",
    });

    expect(isBlocked(proxy(forwarded))).toBe(true);
  });

  it("treatsHostDockerInternalAsRemote", () => {
    expect(isBlocked(proxy(request("GET", "http://host.docker.internal:3000/trigger-api")))).toBe(true);
    expect(isBlocked(proxy(request("POST", "http://host.docker.internal:3000/api/trigger-events")))).toBe(false);
  });
});
