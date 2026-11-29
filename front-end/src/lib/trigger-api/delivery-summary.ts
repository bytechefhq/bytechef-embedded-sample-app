import type { TriggerDeliveryI } from "@/lib/trigger-api/delivery-store";

export interface DeliverySummaryI {
  jobId: string | null;
  reason: string | null;
  subscriptionId: string | null;
}

function readField(body: Record<string, unknown>, field: string): string | null {
  const value = body[field];

  return value == null ? null : String(value);
}

/** The envelope fields worth showing on an event row without expanding the JSON. */
export function summarizeDelivery(delivery: TriggerDeliveryI): DeliverySummaryI {
  const body = delivery.body;

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { jobId: null, reason: null, subscriptionId: null };
  }

  const envelope = body as Record<string, unknown>;

  return {
    jobId: readField(envelope, "jobId"),
    reason: readField(envelope, "reason"),
    subscriptionId: readField(envelope, "subscriptionId"),
  };
}
