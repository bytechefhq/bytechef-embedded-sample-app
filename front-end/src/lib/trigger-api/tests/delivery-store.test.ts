import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearDeliveries,
  hasVerifiedDelivery,
  listDeliveries,
  MAX_DELIVERIES,
  recordDelivery,
  resetDeliveryStoreForTests,
  subscribeToClears,
  subscribeToDeliveries,
  type TriggerDeliveryI,
} from "@/lib/trigger-api/delivery-store";

function delivery(deliveryId: string | null, verified = true): Omit<TriggerDeliveryI, "sequence"> {
  return {
    body: { id: deliveryId },
    deliveryId,
    eventType: "trigger.event",
    receivedAt: new Date().toISOString(),
    rejectionReason: verified ? null : "Signature does not match",
    verified,
  };
}

describe("delivery store", () => {
  beforeEach(() => {
    resetDeliveryStoreForTests();
  });

  it("listsNewestFirst", () => {
    recordDelivery(delivery("first"));
    recordDelivery(delivery("second"));

    expect(listDeliveries().map((storedDelivery) => storedDelivery.deliveryId)).toEqual(["second", "first"]);
  });

  it("keepsOnlyTheLast100", () => {
    for (let index = 0; index <= MAX_DELIVERIES; index++) {
      recordDelivery(delivery(`delivery-${index}`));
    }

    const deliveryIds = listDeliveries().map((storedDelivery) => storedDelivery.deliveryId);

    expect(MAX_DELIVERIES).toBe(100);
    expect(deliveryIds).toHaveLength(100);
    expect(deliveryIds).not.toContain("delivery-0");
    expect(deliveryIds[0]).toBe("delivery-100");
  });

  it("ignoresARetriedDeliveryId", () => {
    expect(recordDelivery(delivery("retried"))).toBe(true);
    expect(recordDelivery(delivery("retried"))).toBe(false);

    expect(listDeliveries()).toHaveLength(1);
  });

  it("storesRejectedDeliveriesEvenWithARepeatedId", () => {
    recordDelivery(delivery("forged", false));
    recordDelivery(delivery("forged", false));

    expect(listDeliveries()).toHaveLength(2);
  });

  it("notifiesListenersAndUnsubscribes", () => {
    const listener = vi.fn();

    const unsubscribe = subscribeToDeliveries(listener);

    const firstDelivery = delivery("first");

    recordDelivery(firstDelivery);

    unsubscribe();

    recordDelivery(delivery("second"));

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(expect.objectContaining(firstDelivery));
  });

  it("remembersAVerifiedDeliveryAfterClear", () => {
    expect(hasVerifiedDelivery()).toBe(false);

    recordDelivery(delivery("first"));

    clearDeliveries();

    expect(listDeliveries()).toHaveLength(0);
    expect(hasVerifiedDelivery()).toBe(true);
  });

  it("doesNotCountRejectedDeliveriesAsReachable", () => {
    recordDelivery(delivery("forged", false));

    expect(hasVerifiedDelivery()).toBe(false);
  });

  it("assignsIncreasingSequenceNumbers", () => {
    recordDelivery(delivery("first"));
    recordDelivery(delivery("second"));

    const [second, first] = listDeliveries();

    expect(second.sequence).toBeGreaterThan(first.sequence);
  });

  it("notifiesClearListeners", () => {
    const listener = vi.fn();

    const unsubscribe = subscribeToClears(listener);

    clearDeliveries();

    unsubscribe();

    clearDeliveries();

    expect(listener).toHaveBeenCalledTimes(1);
  });
});
