import { forwardToByteChef } from "@/app/api/automation/forward";
import { BYTECHEF_EXTERNAL_USER_ID } from "@/lib/config";
import { withFixedParameters } from "@/lib/workflow-builder-agent/tool-shaping";

export async function callWorkflowTool(
  toolName: string,
  parameters: Record<string, unknown>
): Promise<{ body: unknown; status: number }> {
  const response = await forwardToByteChef(
    "POST",
    `/${encodeURIComponent(BYTECHEF_EXTERNAL_USER_ID)}/tools`,
    JSON.stringify({ name: toolName, parameters: withFixedParameters(parameters) })
  );

  const responseText = await response.text();

  let body: unknown = null;

  if (responseText) {
    try {
      body = JSON.parse(responseText);
    } catch {
      body = responseText;
    }
  }

  return { body, status: response.status };
}

export function listGroupWorkflows(): Promise<{ body: unknown; status: number }> {
  return callWorkflowTool("CONNECTEDUSERWORKFLOW_LIST_WORKFLOWS", { scope: "GROUP" });
}
