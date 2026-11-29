"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { TriggerDeliveryI } from "@/lib/trigger-api/delivery-store";
import { summarizeDelivery } from "@/lib/trigger-api/delivery-summary";
import { useEffect, useRef, useState } from "react";

interface LiveEventsPropsI {
  onSubscriptionEvent: () => void;
}

export function LiveEvents({ onSubscriptionEvent }: LiveEventsPropsI) {
  const [connected, setConnected] = useState(false);
  const [deliveries, setDeliveries] = useState<TriggerDeliveryI[]>([]);

  const onSubscriptionEventRef = useRef(onSubscriptionEvent);

  onSubscriptionEventRef.current = onSubscriptionEvent;

  // The server broadcasts a "cleared" event, which empties the list in this tab and every other open tab.
  const clearDeliveries = async () => {
    await fetch("/api/trigger-events", { method: "DELETE" });
  };

  useEffect(() => {
    const eventSource = new EventSource("/api/trigger-events/stream");

    eventSource.onopen = () => setConnected(true);

    // EventSource reconnects on its own; the next snapshot replaces the list.
    eventSource.onerror = () => setConnected(false);

    eventSource.addEventListener("snapshot", (event) => {
      setDeliveries(JSON.parse((event as MessageEvent<string>).data));
    });

    eventSource.addEventListener("cleared", () => {
      setDeliveries([]);
    });

    eventSource.addEventListener("delivery", (event) => {
      const delivery: TriggerDeliveryI = JSON.parse((event as MessageEvent<string>).data);

      setDeliveries((currentDeliveries) => [delivery, ...currentDeliveries].slice(0, 100));

      if (delivery.verified && delivery.eventType?.startsWith("subscription.")) {
        onSubscriptionEventRef.current();
      }
    });

    return () => {
      eventSource.close();
    };
  }, []);

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="flex flex-col gap-1.5">
          <CardTitle className="flex items-center gap-2">
            Live events
            <span
              aria-label={connected ? "Connected" : "Disconnected"}
              className={`inline-block size-2 rounded-full ${connected ? "bg-green-500" : "bg-muted-foreground"}`}
            />
          </CardTitle>

          <CardDescription>Deliveries received at /api/trigger-events, newest first.</CardDescription>
        </div>

        <Button disabled={!deliveries.length} onClick={clearDeliveries} size="sm" type="button" variant="outline">
          Clear
        </Button>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {!deliveries.length && (
          <p className="text-sm text-muted-foreground">
            Waiting for events. Use <strong>Send test event</strong> in Settings &gt; Trigger Events, or make the
            subscribed trigger fire in the connected app.
          </p>
        )}

        {deliveries.map((delivery) => {
          const { jobId, reason, subscriptionId } = summarizeDelivery(delivery);

          return (
            <details
              className={`rounded-md border p-3 ${delivery.verified ? "" : "border-red-200 bg-red-50"}`}
              key={delivery.sequence}
            >
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">{delivery.eventType || "unknown event"}</span>

                {subscriptionId && <span className="text-muted-foreground">subscription {subscriptionId}</span>}

                {jobId && <span className="text-muted-foreground">job {jobId}</span>}

                {reason && <Badge variant="outline">{reason}</Badge>}

                <span className="text-muted-foreground">{new Date(delivery.receivedAt).toLocaleTimeString()}</span>

                {delivery.verified ? (
                  <Badge variant="secondary">verified</Badge>
                ) : (
                  <Badge variant="destructive">rejected: {delivery.rejectionReason}</Badge>
                )}
              </summary>

              <pre className="mt-2 max-h-80 overflow-auto rounded-md bg-muted p-3 text-xs">
                {typeof delivery.body === "string" ? delivery.body : JSON.stringify(delivery.body, null, 2)}
              </pre>
            </details>
          );
        })}
      </CardContent>
    </Card>
  );
}
