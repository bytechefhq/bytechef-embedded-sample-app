import type { ComponentConnection, Integration, Workflow } from "@/lib/api";

const WORKFLOW_WRITING_TOOL_NAMES = new Set([
  "CONNECTEDUSERWORKFLOW_CREATE_WORKFLOW",
  "CONNECTEDUSERWORKFLOW_UPDATE_WORKFLOW",
]);

export interface RequiredAccountI {
  componentName: string;
  connected: boolean;
  integrationId: number | null;
  title: string;
}

export interface WorkflowAccountsI {
  accounts: RequiredAccountI[];
  workflowEnabled: boolean;
}

interface AccountSourcesI {
  fetchComponentConnections: (componentName: string) => Promise<ComponentConnection[]>;
  fetchIntegrations: () => Promise<Integration[]>;
  fetchWorkflows: () => Promise<Workflow[]>;
}

function readWrittenWorkflowUuid(part: unknown): string | undefined {
  if (!part || typeof part !== "object") {
    return undefined;
  }

  const { result, toolName, type } = part as { result?: unknown; toolName?: unknown; type?: unknown };

  if (type !== "tool-call" || typeof toolName !== "string" || !WORKFLOW_WRITING_TOOL_NAMES.has(toolName)) {
    return undefined;
  }

  if (!result || typeof result !== "object") {
    return undefined;
  }

  const { workflowUuid } = result as { workflowUuid?: unknown };

  return typeof workflowUuid === "string" && workflowUuid ? workflowUuid : undefined;
}

export function collectWrittenWorkflowUuids(parts: readonly unknown[]): string[] {
  const workflowUuids = parts.map(readWrittenWorkflowUuid).filter((workflowUuid) => workflowUuid !== undefined);

  return [...new Set(workflowUuids)];
}

function findIntegrationId(componentName: string, integrations: Integration[]): number | null {
  const integrationIds = integrations
    .filter((integration) => integration.componentName === componentName)
    .map((integration) => integration.id);

  return integrationIds.length ? Math.min(...integrationIds) : null;
}

export async function fetchWorkflowAccounts(
  workflowUuid: string,
  { fetchComponentConnections, fetchIntegrations, fetchWorkflows }: AccountSourcesI
): Promise<WorkflowAccountsI> {
  const workflows = await fetchWorkflows();

  const workflow = workflows.find((candidate) => candidate.workflowUuid === workflowUuid);

  const requiredComponents = (workflow?.components ?? []).filter(
    (component) => component.connectionRequired && !component.provided
  );

  const accounts = await Promise.all(
    requiredComponents.map(async (component) => {
      const connections = await fetchComponentConnections(component.name);

      return {
        componentName: component.name,
        connected: connections.length > 0,
        integrationId: component.integrationId ?? null,
        title: component.title || component.name,
      };
    })
  );

  const workflowEnabled = workflow?.enabled ?? false;

  if (!accounts.some((account) => !account.connected && account.integrationId === null)) {
    return { accounts, workflowEnabled };
  }

  const integrations = await fetchIntegrations();

  return {
    accounts: accounts.map((account) => ({
      ...account,
      integrationId: account.integrationId ?? findIntegrationId(account.componentName, integrations),
    })),
    workflowEnabled,
  };
}
