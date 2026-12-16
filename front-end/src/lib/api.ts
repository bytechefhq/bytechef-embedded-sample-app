// API utility functions for making authenticated requests

import {
  BACKEND_APP_BASE_URL,
  BYTECHEF_APP_BASE_URL,
  BYTECHEF_ENVIRONMENT,
  BYTECHEF_EXTERNAL_USER_ID,
} from "@/lib/config";

// Store token in memory
let authToken: string | null = null;

const DEFAULT_USER_PAYLOAD = {
    externalUserId: BYTECHEF_EXTERNAL_USER_ID,
    name: 'John Doe'
} as const;

// Interface for token request payload
interface TokenRequestPayload {
    externalUserId: string;
    name: string;
}

interface TokenResponse {
    token: string;
}

// Workflow interfaces
export interface Workflow {
  // MISSING_CONNECTION:<component>, INPUT_REQUIRED:<input>, UPDATE_PENDING or INVALID_WORKFLOW:<errorCount>; null when healthy.
  attentionReason?: string | null;
  // For a REFERENCE, the uuid of the catalog template it points at: the id the activation dialog opens it by.
  automationUuid?: string;
  components?: AutomationProjectComponent[];
  // For COPY rows, the uuid of the template the copy was made from.
  copiedFromWorkflowUuid?: string;
  createdDate?: string;
  description: string;
  enabled: boolean;
  // REFERENCE: an activated catalog template (it follows the template and has no version of its own);
  // COPY: the user's own workflow, copied from a template or created blank.
  kind?: 'COPY' | 'REFERENCE';
  label: string;
  lastModifiedDate?: string;
  // Whether AI agents can call the workflow as an MCP tool. Null when no MCP server offers it to the user.
  mcpEnabled?: boolean | null;
  name: string;
  // True when the workflow call trigger is its only trigger, so it only runs when an AI agent calls it.
  toolOnly?: boolean;
  workflowUuid?: string;
  workflowVersion?: number;
}

export interface CreateWorkflowPayload {
  label: string;
  description: string;
}

// Automation project interfaces
export interface AutomationProjectComponent {
  name: string;
  title: string;
  icon: string;
  connectionRequired?: boolean;
  integrationId?: number | null;
  provided?: boolean;
}

export interface AutomationProjectWorkflowTemplate {
  id: string;
  label: string;
  description: string;
  components: AutomationProjectComponent[];
}

export interface AutomationProject {
  id: number;
  name: string;
  description: string;
  workflowTemplates: AutomationProjectWorkflowTemplate[];
}

// A connection the user already created for a given component, returned by
// GET /api/embedded/v1/components/{componentName}/connections
export interface ComponentConnection {
  id: number;
  name: string;
}

/**
 * Fetch all workflows
 * @returns Promise that resolves to an array of workflows
 */
export async function fetchWorkflows(): Promise<Workflow[]> {
  const response = await fetchWithAuth('/api/embedded/v1/automation/workflows', {
    method: 'GET'
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch workflows: ${response.status}`);
  }

  return response.json();
}

/**
 * Enable or disable a workflow
 * @param workflowUuid The uuid of the workflow
 * @param enable Whether to enable or disable the workflow
 * @returns Promise that resolves to the fetch response
 */
export async function enableWorkflow(workflowUuid: string, enable: boolean): Promise<Response> {
  const response = await fetchWithAuth(`/api/embedded/v1/automation/workflows/${workflowUuid}/enable`, {
    method: enable ? 'POST' : 'DELETE'
  });

  if (!response.ok) {
    const problem = await response.json().catch(() => null);

    if (problem?.invalidWorkflowErrorCount) {
      throw new Error(
        `it has ${problem.invalidWorkflowErrorCount} validation error(s). Fix them in the workflow, then enable it again.`
      );
    }

    throw new Error(problem?.detail || `the server answered ${response.status}`);
  }

  return response;
}

/**
 * Make a workflow available, or no longer available, to AI agents on every MCP server that offers it to the user
 * @param workflowUuid The uuid of the workflow
 * @param enable Whether AI agents can call the workflow as a tool
 */
export async function enableMcpWorkflow(workflowUuid: string, enable: boolean): Promise<void> {
  const response = await fetchWithAuth(`/api/embedded/v1/automation/workflows/${workflowUuid}/mcp/enable`, {
    method: enable ? 'POST' : 'DELETE'
  });

  if (!response.ok) {
    throw new Error(`the server answered ${response.status}`);
  }
}

export interface Integration {
  category?: string;
  componentName?: string;
  description?: string;
  icon?: string;
  id: number;
  integrationInstances?: unknown[];
  name: string;
}

/**
 * Fetch the integrations the user can connect
 */
export async function fetchIntegrations(): Promise<Integration[]> {
  const response = await fetchWithAuth('/api/embedded/v1/integrations', {
    method: 'GET'
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch integrations: ${response.status}`);
  }

  return response.json();
}

export interface IntegrationMcpTool {
  description?: string;
  id: number;
  label?: string;
  name: string;
}

export interface IntegrationInstanceMcpTool {
  enabled: boolean;
  mcpToolId: number;
}

export interface IntegrationMcpWorkflow {
  description?: string;
  label?: string;
  workflowUuid: string;
}

export interface IntegrationInstanceMcpWorkflow {
  enabled: boolean;
  workflowUuid: string;
}

export interface IntegrationDetails {
  id: number;
  integrationInstances?: Array<{
    id: number;
    mcpTools?: IntegrationInstanceMcpTool[];
    mcpWorkflows?: IntegrationInstanceMcpWorkflow[];
  }>;
  mcpTools?: IntegrationMcpTool[];
  mcpWorkflows?: IntegrationMcpWorkflow[];
  name: string;
}

/**
 * Fetch an integration with the MCP tools it offers and the user's instances of it
 * @param integrationId The id of the integration
 */
export async function fetchIntegration(integrationId: number): Promise<IntegrationDetails> {
  const response = await fetchWithAuth(`/api/embedded/v1/integrations/${integrationId}`, {
    method: 'GET'
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch integration ${integrationId}: ${response.status}`);
  }

  return response.json();
}

/**
 * Make an integration's MCP tool available, or no longer available, to AI agents for one of the user's instances
 * @param integrationInstanceId The id of the user's integration instance
 * @param mcpToolId The id of the MCP tool
 * @param enable Whether AI agents can call the tool
 */
export async function enableMcpIntegrationTool(
  integrationInstanceId: number,
  mcpToolId: number,
  enable: boolean
): Promise<void> {
  const response = await fetchWithAuth(
    `/api/embedded/v1/integration-instances/${integrationInstanceId}/mcp-tools/${mcpToolId}/enable`,
    { method: enable ? 'POST' : 'DELETE' }
  );

  if (!response.ok) {
    throw new Error(`the server answered ${response.status}`);
  }
}

/**
 * Make an integration's workflow tool available, or no longer available, to AI agents for one of the user's instances
 * @param integrationInstanceId The id of the user's integration instance
 * @param workflowUuid The uuid of the integration workflow
 * @param enable Whether AI agents can call the workflow
 */
export async function enableMcpIntegrationWorkflow(
  integrationInstanceId: number,
  workflowUuid: string,
  enable: boolean
): Promise<void> {
  const response = await fetchWithAuth(
    `/api/embedded/v1/integration-instances/${integrationInstanceId}/mcp-workflows/${workflowUuid}/enable`,
    { method: enable ? 'POST' : 'DELETE' }
  );

  if (!response.ok) {
    throw new Error(`the server answered ${response.status}`);
  }
}

/**
 * Remove an activated template (a reference) for the current user
 * @param workflowUuid The uuid of the activated template
 */
export async function deprovisionWorkflowReference(workflowUuid: string): Promise<Response> {
  return fetchWithAuth(`/api/embedded/v1/automation/workflow-templates/${workflowUuid}/provision`, {
    method: 'DELETE'
  });
}

export async function deleteWorkflow(workflowUuid: string): Promise<Response> {
  return fetchWithAuth(`/api/embedded/v1/automation/workflows/${workflowUuid}`, {
    method: 'DELETE'
  });
}

/**
 * Create a new workflow
 * @param payload The workflow creation payload
 * @returns Promise that resolves to the fetch response
 */
export async function createWorkflow(payload: CreateWorkflowPayload): Promise<Response> {
  return fetchWithAuth('/api/embedded/v1/automation/workflows', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      definition: `{
        "label": "${payload.label}",
        "description": "${payload.description}",
        "triggers": [
          {
            "label": "Productboard",
            "name": "trigger_1",
            "parameters": {},
            "type": "productboard/v1/newNote"
          }
         ],
        "tasks": []
      }`
    })
  });
}

/**
 * Fetch all automation projects (grouped by project, with their workflow templates)
 * @returns Promise that resolves to an array of automation projects
 */
export async function fetchAutomationProjects(): Promise<AutomationProject[]> {
  const response = await fetchWithAuth('/api/embedded/v1/automation/projects', {
    method: 'GET'
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch automation projects: ${response.status}`);
  }

  return response.json();
}

/**
 * Copy a workflow template into a new workflow for the current user
 * @param workflowUuid The uuid of the workflow template to copy
 * @returns Promise that resolves to the uuid of the newly created workflow
 */
export async function copyWorkflowTemplate(workflowUuid: string): Promise<string> {
  const response = await fetchWithAuth(`/api/embedded/v1/automation/workflow-templates/${workflowUuid}/copy`, {
    method: 'POST'
  });

  if (!response.ok) {
    throw new Error(`Failed to copy workflow template: ${response.status}`);
  }

  const newWorkflowUuid = (await response.text()).trim();

  // The endpoint may return the uuid as a JSON string or as plain text.
  return newWorkflowUuid.startsWith('"') && newWorkflowUuid.endsWith('"')
    ? newWorkflowUuid.slice(1, -1)
    : newWorkflowUuid;
}

/**
 * Generate a new workflow from a natural language prompt using AI Copilot
 * @param prompt Natural language description of the workflow to build
 * @param systemPrompt Optional additional instructions merged into the builder agent's system prompt
 * @returns Promise that resolves to the uuid of the newly created workflow
 */
export async function generateWorkflow(prompt: string, systemPrompt?: string): Promise<string> {
  const trimmedSystemPrompt = systemPrompt?.trim();

  const response = await fetchWithAuth('/api/embedded/v1/automation/workflows/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(
      trimmedSystemPrompt ? {prompt, systemPrompt: trimmedSystemPrompt} : {prompt}
    )
  });

  if (!response.ok) {
    throw new Error(`Failed to generate workflow: ${response.status}`);
  }

  const newWorkflowUuid = (await response.text()).trim();

  return newWorkflowUuid.startsWith('"') && newWorkflowUuid.endsWith('"')
    ? newWorkflowUuid.slice(1, -1)
    : newWorkflowUuid;
}

/**
 * Create a workflow from a raw ByteChef workflow-definition JSON string.
 *
 * This is the single call a custom builder needs to persist a workflow: the
 * embedded endpoint derives the user from the bearer token and returns the new
 * workflow's uuid. Backed by ConnectedUserProjectWorkflowApiController.createFrontendProjectWorkflow.
 *
 * @param definition A complete workflow-definition JSON string (see buildWorkflowDefinition)
 * @returns the new workflowUuid
 */
export async function createBuilderWorkflow(definition: string): Promise<string> {
  const response = await fetchWithAuth('/api/embedded/v1/automation/workflows', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({definition})
  });

  if (!response.ok) {
    throw new Error(`Failed to create workflow: ${response.status}`);
  }

  const workflowUuid = (await response.text()).trim();

  return workflowUuid.startsWith('"') && workflowUuid.endsWith('"')
    ? workflowUuid.slice(1, -1)
    : workflowUuid;
}

/**
 * List the connections the current user already has for a given component
 * (e.g. "googleMail", "slack").
 *
 * @param componentName the ByteChef component name
 * @returns the user's existing connections for that component
 */
export async function fetchComponentConnections(componentName: string): Promise<ComponentConnection[]> {
  const response = await fetchWithAuth(`/api/embedded/v1/components/${componentName}/connections`, {
    method: 'GET'
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch connections for ${componentName}: ${response.status}`);
  }

  return response.json();
}

/**
 * Bind an existing connection to a specific node of a saved workflow.
 *
 * The workflowConnectionKey is the connection key within the node; for the
 * single-connection components used here it equals the component name.
 * Backed by ConnectedUserProjectWorkflowApiController.updateFrontendWorkflowConfigurationConnection (HTTP PUT).
 *
 * @param workflowUuid uuid returned by createBuilderWorkflow
 * @param workflowNodeName the node's name in the definition (e.g. "trigger_1", "slack_1")
 * @param workflowConnectionKey the connection key (component name here)
 * @param connectionId the connection to bind
 */
export async function bindWorkflowNodeConnection(
  workflowUuid: string,
  workflowNodeName: string,
  workflowConnectionKey: string,
  connectionId: number
): Promise<Response> {
  return fetchWithAuth(
    `/api/embedded/v1/automation/workflows/${workflowUuid}/workflow-nodes/${workflowNodeName}/connection/${workflowConnectionKey}`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({connectionId})
    }
  );
}

/**
 * Get the current token, fetching it if necessary
 * @returns Promise that resolves to the token
 */
export async function getToken(): Promise<string> {
  if (!authToken || isExpiring(authToken)) {
    return fetchToken();
  }

  return authToken;
}

// The cached JWT is reused across requests, so fetch a new one shortly before it expires instead of sending a token
// ByteChef rejects with 403.
function isExpiring(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));

    return typeof payload.exp === 'number' && payload.exp * 1000 - Date.now() < 30_000;
  } catch {
    return true;
  }
}

/**
 * Make an authenticated API request
 * @param url The URL to fetch
 * @param options Fetch options
 * @returns Promise that resolves to the fetch response
 */
async function fetchWithAuth(url: string, options: RequestInit = {}): Promise<Response> {
  const token = await getToken();

  const headers = {
    ...options.headers,
    'Authorization': `Bearer ${token}`,
    'X-ENVIRONMENT': BYTECHEF_ENVIRONMENT
  };

  return fetch(`${BYTECHEF_APP_BASE_URL}${url}`, {
    ...options,
    headers,
    cache: options.cache || 'no-cache'
  });
}

/**
 * Fetch the authentication token from the backend
 * @param userPayload - User data for token request
 * @returns Promise that resolves to the token
 */
async function fetchToken(userPayload: TokenRequestPayload = DEFAULT_USER_PAYLOAD): Promise<string> {
  try {
    const response = await fetch(`${BACKEND_APP_BASE_URL}/api/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(userPayload),
      cache: 'no-cache'
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch token: ${response.status}`);
    }

    const data: TokenResponse = await response.json();

    authToken = data.token;

    return authToken;
  } catch (error) {
    console.error('Error fetching token:', error);

    throw error;
  }
}
