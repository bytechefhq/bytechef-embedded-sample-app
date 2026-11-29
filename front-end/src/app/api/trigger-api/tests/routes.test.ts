import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/api/automation/forward", () => ({
  forwardToByteChef: vi.fn(async () => NextResponse.json({})),
}));

import { forwardToByteChef } from "@/app/api/automation/forward";
import { POST as postAction } from "@/app/api/trigger-api/subscriptions/[id]/[action]/route";
import { DELETE as deleteSubscription } from "@/app/api/trigger-api/subscriptions/[id]/route";
import { GET as listSubscriptions, POST as subscribe } from "@/app/api/trigger-api/subscriptions/route";
import { GET as listTriggers } from "@/app/api/trigger-api/triggers/route";

const forwardMock = vi.mocked(forwardToByteChef);

describe("trigger API proxy routes", () => {
  beforeEach(() => {
    forwardMock.mockClear();
  });

  it("forwardsTheTriggerListPath", async () => {
    await listTriggers(
      new Request("http://localhost:3000/api/trigger-api/triggers?componentName=slack&componentVersion=1")
    );

    expect(forwardMock).toHaveBeenCalledWith("GET", "/1234567890/components/slack/versions/1/triggers");
  });

  it("rejectsATriggerListWithoutComponent", async () => {
    const response = await listTriggers(new Request("http://localhost:3000/api/trigger-api/triggers?componentVersion=1"));

    expect(response.status).toBe(400);
    expect(forwardMock).not.toHaveBeenCalled();
  });

  it("forwardsASubscribeCallWithoutWebhookUrl", async () => {
    await subscribe(
      new Request("http://localhost:3000/api/trigger-api/subscriptions", {
        body: JSON.stringify({
          componentName: "slack",
          componentVersion: 1,
          externalId: "sub-42",
          input: { channel: "C0123" },
          name: "Support",
          triggerName: "newMessage",
          webhookUrl: "https://example.com/hook",
        }),
        method: "POST",
      })
    );

    const [method, path, body] = forwardMock.mock.calls[0];

    expect(method).toBe("POST");
    expect(path).toBe("/1234567890/components/slack/versions/1/triggers/newMessage/subscriptions");
    expect(JSON.parse(body as string)).toEqual({
      externalId: "sub-42",
      input: { channel: "C0123" },
      name: "Support",
    });
  });

  it("forwardsTheSubscriptionList", async () => {
    await listSubscriptions();

    expect(forwardMock).toHaveBeenCalledWith("GET", "/1234567890/trigger-subscriptions");
  });

  it("forwardsDeleteAndEnable", async () => {
    await deleteSubscription(new Request("http://localhost:3000"), { params: Promise.resolve({ id: "17" }) });
    await postAction(new Request("http://localhost:3000", { method: "POST" }), {
      params: Promise.resolve({ action: "enable", id: "17" }),
    });

    expect(forwardMock).toHaveBeenCalledWith("DELETE", "/1234567890/trigger-subscriptions/17");
    expect(forwardMock).toHaveBeenCalledWith("POST", "/1234567890/trigger-subscriptions/17/enable");
  });

  it("rejectsAnUnknownAction", async () => {
    const response = await postAction(new Request("http://localhost:3000", { method: "POST" }), {
      params: Promise.resolve({ action: "pause", id: "17" }),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Unknown action" });
    expect(forwardMock).not.toHaveBeenCalled();
  });
});
