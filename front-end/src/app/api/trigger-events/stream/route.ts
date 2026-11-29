import {
  listDeliveries,
  subscribeToClears,
  subscribeToDeliveries,
  type TriggerDeliveryI,
} from "@/lib/trigger-api/delivery-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PING_INTERVAL_MILLIS = 15_000;

// Server-Sent Events: a "snapshot" of the stored deliveries on connect, then one "delivery" event per new delivery and
// a "cleared" event when any tab clears the list.
export async function GET(request: Request): Promise<Response> {
  const encoder = new TextEncoder();

  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };

      send(`event: snapshot\ndata: ${JSON.stringify(listDeliveries())}\n\n`);

      const unsubscribe = subscribeToDeliveries((delivery: TriggerDeliveryI) => {
        send(`event: delivery\ndata: ${JSON.stringify(delivery)}\n\n`);
      });

      const unsubscribeFromClears = subscribeToClears(() => {
        send("event: cleared\ndata: {}\n\n");
      });

      const pingInterval = setInterval(() => send(": ping\n\n"), PING_INTERVAL_MILLIS);

      cleanup = () => {
        clearInterval(pingInterval);
        unsubscribe();
        unsubscribeFromClears();
      };

      request.signal.addEventListener("abort", () => {
        cleanup();

        try {
          controller.close();
        } catch {
          // The stream is already closed.
        }
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream",
    },
  });
}
