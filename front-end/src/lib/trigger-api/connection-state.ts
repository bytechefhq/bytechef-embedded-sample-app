// Whether the connected user can subscribe to a component's triggers: ByteChef needs an enabled integration instance
// with valid credentials (subscribe answers 400 USER_INPUT_ERROR otherwise).

export type ConnectionStateType = "CONNECTED" | "DISABLED" | "INVALID_CREDENTIALS" | "NOT_CONNECTED";

export interface IntegrationI {
  componentName?: string;
  integrationInstances?: { credentialStatus?: string; enabled?: boolean; id: number }[];
  name: string;
}

export function findConnectionState(
  integrations: IntegrationI[],
  componentName: string | null
): ConnectionStateType {
  const instances = integrations
    .filter((integration) => componentName && integration.componentName === componentName)
    .flatMap((integration) => integration.integrationInstances ?? []);

  if (!instances.length) {
    return "NOT_CONNECTED";
  }

  const enabledInstances = instances.filter((instance) => instance.enabled !== false);

  if (!enabledInstances.length) {
    return "DISABLED";
  }

  if (enabledInstances.some((instance) => instance.credentialStatus !== "INVALID")) {
    return "CONNECTED";
  }

  return "INVALID_CREDENTIALS";
}
