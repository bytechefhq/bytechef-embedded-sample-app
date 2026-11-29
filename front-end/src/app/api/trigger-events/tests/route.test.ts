import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { POST } from "@/app/api/trigger-events/route";
import { GET as getSetup } from "@/app/api/trigger-events/setup/route";
import { listDeliveries, resetDeliveryStoreForTests } from "@/lib/trigger-api/delivery-store";

const SECRET = "whsec_test";

function signedRequest(body: string, deliveryId: string, secret = SECRET): Request {
  const timestamp = Date.now();
  const signature = crypto.createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");

  return new Request("http://localhost:3000/api/trigger-events", {
    body,
    headers: {
      "Content-Type": "application/json",
      "X-ByteChef-Delivery": deliveryId,
      "X-ByteChef-Event": "trigger.event",
      "X-ByteChef-Signature": `t=${timestamp},v1=${signature}`,
      "X-ByteChef-Timestamp": String(timestamp),
    },
    method: "POST",
  });
}

const EVENT_BODY = JSON.stringify({ data: { text: "Hello" }, id: "delivery-1", type: "trigger.event" });

describe("POST /api/trigger-events", () => {
  beforeEach(() => {
    resetDeliveryStoreForTests();

    process.env.BYTECHEF_TRIGGER_EVENTS_SIGNING_SECRET = SECRET;
  });

  afterEach(() => {
    delete process.env.BYTECHEF_TRIGGER_EVENTS_SIGNING_SECRET;
  });

  it("acceptsASignedEvent", async () => {
    const response = await POST(signedRequest(EVENT_BODY, "delivery-1"));

    const [storedDelivery] = listDeliveries();

    expect(response.status).toBe(204);
    expect(listDeliveries()).toHaveLength(1);
    expect(storedDelivery.verified).toBe(true);
    expect(storedDelivery.eventType).toBe("trigger.event");
    expect(storedDelivery.deliveryId).toBe("delivery-1");
    expect(storedDelivery.body).toEqual(JSON.parse(EVENT_BODY));
  });

  it("rejectsABadSignature", async () => {
    const response = await POST(signedRequest(EVENT_BODY, "delivery-1", "whsec_other"));

    const [storedDelivery] = listDeliveries();

    expect(response.status).toBe(401);
    expect(storedDelivery.verified).toBe(false);
    expect(storedDelivery.rejectionReason).toBe("Signature does not match");
  });

  it("answers503WithoutASecret", async () => {
    delete process.env.BYTECHEF_TRIGGER_EVENTS_SIGNING_SECRET;

    const response = await POST(signedRequest(EVENT_BODY, "delivery-1"));

    const [storedDelivery] = listDeliveries();

    expect(response.status).toBe(503);
    expect(storedDelivery.verified).toBe(false);
    expect(storedDelivery.rejectionReason).toBe("Signing secret is not configured");
  });

  it("keepsANonJsonBodyAsText", async () => {
    const response = await POST(signedRequest("not json", "delivery-1"));

    const [storedDelivery] = listDeliveries();

    expect(response.status).toBe(204);
    expect(storedDelivery.verified).toBe(true);
    expect(storedDelivery.body).toBe("not json");
  });

  it("answers204ForARetryWithoutDuplicating", async () => {
    const firstResponse = await POST(signedRequest(EVENT_BODY, "delivery-1"));
    const retryResponse = await POST(signedRequest(EVENT_BODY, "delivery-1"));

    expect(firstResponse.status).toBe(204);
    expect(retryResponse.status).toBe(204);
    expect(listDeliveries()).toHaveLength(1);
  });

  it("setupReportsSecretAndReachability", async () => {
    const setupBefore = await (await getSetup()).json();

    await POST(signedRequest(EVENT_BODY, "delivery-1"));

    const setupAfter = await (await getSetup()).json();

    expect(setupBefore).toEqual({ signingSecretConfigured: true, webhookReachable: false });
    expect(setupAfter).toEqual({ signingSecretConfigured: true, webhookReachable: true });
  });

  it("setupReportsAMissingSecret", async () => {
    delete process.env.BYTECHEF_TRIGGER_EVENTS_SIGNING_SECRET;

    expect(await (await getSetup()).json()).toEqual({ signingSecretConfigured: false, webhookReachable: false });
  });

  it("acceptsASecretWithSurroundingWhitespaceOrQuotes", async () => {
    process.env.BYTECHEF_TRIGGER_EVENTS_SIGNING_SECRET = ` "${SECRET}"\n`;

    const response = await POST(signedRequest(EVENT_BODY, "delivery-1"));

    expect(response.status).toBe(204);
  });
});
