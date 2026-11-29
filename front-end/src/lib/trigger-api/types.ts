// Shapes of the embedded Trigger API responses the playground reads.

export type TriggerTypeType = "STATIC_WEBHOOK" | "DYNAMIC_WEBHOOK" | "POLLING" | "HYBRID" | "LISTENER" | "CALLABLE";

export interface TriggerI {
  description?: string;
  hasDynamicOutput?: boolean;
  inputSchema: string | null;
  name: string;
  outputSchema: string | null;
  title?: string;
  type: TriggerTypeType;
}

export type TriggerSubscriptionStatusType = "ENABLED" | "DISABLED" | "CONNECTION_ERROR" | "FAILED";

export interface TriggerSubscriptionI {
  componentName: string;
  componentVersion: number;
  createdDate: string;
  error?: { code: string; message?: string };
  externalId?: string;
  id: number;
  input: Record<string, unknown>;
  lastDeliveryError?: string;
  lastDeliveryStatus?: string;
  lastEventDate?: string;
  lastModifiedDate: string;
  name?: string;
  staticWebhookUrl?: string;
  status: TriggerSubscriptionStatusType;
  triggerName: string;
}
