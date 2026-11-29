import { describe, expect, it } from "vitest";

import type { TriggerDeliveryI } from "@/lib/trigger-api/delivery-store";
import { summarizeDelivery } from "@/lib/trigger-api/delivery-summary";

function deliveryWithBody(body: unknown): TriggerDeliveryI {
  return {
    body,
    deliveryId: "d-1",
    eventType: "trigger.event",
    receivedAt: "2026-11-29T10:00:00.000Z",
    rejectionReason: null,
    sequence: 1,
    verified: true,
  };
}

describe("summarizeDelivery", () => {
  it("readsSubscriptionIdAndJobId", () => {
    expect(summarizeDelivery(deliveryWithBody({ jobId: 8841, subscriptionId: 17 }))).toEqual({
      jobId: "8841",
      reason: null,
      subscriptionId: "17",
    });
  });

  it("readsTheDisableReason", () => {
    expect(
      summarizeDelivery(deliveryWithBody({ reason: "CONNECTION_DELETED", subscriptionId: 12 })).reason
    ).toBe("CONNECTION_DELETED");
  });

  it.each(["plain text", null, 5, ["a"]])("returnsNullsForANonObjectBody %s", (body) => {
    expect(summarizeDelivery(deliveryWithBody(body))).toEqual({ jobId: null, reason: null, subscriptionId: null });
  });
});
