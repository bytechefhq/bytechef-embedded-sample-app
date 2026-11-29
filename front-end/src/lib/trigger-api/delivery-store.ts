// In-memory store of the trigger event deliveries the receiver got. It lives on globalThis so that it survives Next.js
// hot reloads in development and is shared by the receiver and the stream routes. A real backend would persist
// events, deduplicate on X-ByteChef-Delivery in its database and process them asynchronously.

export const MAX_DELIVERIES = 100;

export interface TriggerDeliveryI {
  body: unknown;
  deliveryId: string | null;
  eventType: string | null;
  receivedAt: string;
  rejectionReason: string | null;
  // Increases with every stored delivery; a stable key for the UI.
  sequence: number;
  verified: boolean;
}

type DeliveryListenerType = (delivery: TriggerDeliveryI) => void;

interface DeliveryStoreStateI {
  clearListeners: Set<() => void>;
  deliveries: TriggerDeliveryI[];
  listeners: Set<DeliveryListenerType>;
  nextSequence: number;
  verifiedSeen: boolean;
}

const globalStore = globalThis as typeof globalThis & { __bytechefTriggerDeliveryStore?: DeliveryStoreStateI };

function getState(): DeliveryStoreStateI {
  if (!globalStore.__bytechefTriggerDeliveryStore) {
    globalStore.__bytechefTriggerDeliveryStore = {
      clearListeners: new Set(),
      deliveries: [],
      listeners: new Set(),
      nextSequence: 1,
      verifiedSeen: false,
    };
  }

  return globalStore.__bytechefTriggerDeliveryStore;
}

/**
 * Stores a delivery, newest first. Returns false, and stores nothing, when a verified delivery with the same id is
 * already stored: ByteChef retries a delivery with the same X-ByteChef-Delivery id until it gets a 2xx.
 */
export function recordDelivery(deliveryWithoutSequence: Omit<TriggerDeliveryI, "sequence">): boolean {
  const state = getState();

  const delivery: TriggerDeliveryI = { ...deliveryWithoutSequence, sequence: state.nextSequence };

  if (
    delivery.verified &&
    delivery.deliveryId &&
    state.deliveries.some(
      (storedDelivery) => storedDelivery.verified && storedDelivery.deliveryId === delivery.deliveryId
    )
  ) {
    return false;
  }

  state.nextSequence += 1;
  state.deliveries = [delivery, ...state.deliveries].slice(0, MAX_DELIVERIES);

  if (delivery.verified) {
    state.verifiedSeen = true;
  }

  for (const listener of state.listeners) {
    listener(delivery);
  }

  return true;
}

export function listDeliveries(): TriggerDeliveryI[] {
  return [...getState().deliveries];
}

export function clearDeliveries(): void {
  const state = getState();

  state.deliveries = [];

  for (const clearListener of state.clearListeners) {
    clearListener();
  }
}

export function subscribeToClears(clearListener: () => void): () => void {
  const state = getState();

  state.clearListeners.add(clearListener);

  return () => {
    state.clearListeners.delete(clearListener);
  };
}

export function hasVerifiedDelivery(): boolean {
  return getState().verifiedSeen;
}

export function subscribeToDeliveries(listener: DeliveryListenerType): () => void {
  const state = getState();

  state.listeners.add(listener);

  return () => {
    state.listeners.delete(listener);
  };
}

export function resetDeliveryStoreForTests(): void {
  globalStore.__bytechefTriggerDeliveryStore = undefined;
}
