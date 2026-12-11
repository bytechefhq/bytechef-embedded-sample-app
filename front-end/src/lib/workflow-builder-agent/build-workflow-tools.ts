import { tool as defineTool, jsonSchema, type JSONSchema7, type Tool } from "ai";

import { getToken } from "@/lib/api";
import { BYTECHEF_APP_BASE_URL, BYTECHEF_ENVIRONMENT, BYTECHEF_EXTERNAL_USER_ID } from "@/lib/config";
import { stripFixedParameters, withFixedParameters } from "@/lib/workflow-builder-agent/tool-shaping";

export const TOOL_API_TIMEOUT_MILLIS = 290_000;

const TIMEOUT_ERROR_NAMES = ["AbortError", "TimeoutError"];

interface ByteChefToolI {
  function: {
    description: string;
    name: string;
    parameters: string;
  };
  type: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type WorkflowToolsType = Record<string, Tool<any, any>>;

function isTimeout(error: unknown): boolean {
  return error instanceof Error && TIMEOUT_ERROR_NAMES.includes(error.name);
}

function toolApiSignal(requestSignal: AbortSignal | undefined): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(TOOL_API_TIMEOUT_MILLIS);

  return requestSignal ? AbortSignal.any([requestSignal, timeoutSignal]) : timeoutSignal;
}

export async function buildWorkflowTools(
  fetchImplementation: typeof fetch,
  requestSignal?: AbortSignal
): Promise<WorkflowToolsType> {
  const jwtToken = await getToken();
  const toolApiUrl = `${BYTECHEF_APP_BASE_URL}/api/embedded/v1/${encodeURIComponent(BYTECHEF_EXTERNAL_USER_ID)}/tools`;

  let listingResponse: Response;

  try {
    listingResponse = await fetchImplementation(`${toolApiUrl}?components=connectedUserWorkflow`, {
      headers: { Authorization: `Bearer ${jwtToken}`, "X-Environment": BYTECHEF_ENVIRONMENT },
      method: "GET",
      signal: toolApiSignal(requestSignal),
    });
  } catch (error) {
    if (!requestSignal?.aborted) {
      console.error("Failed to fetch workflow tools:", error);
    }

    return {};
  }

  if (!listingResponse.ok) {
    console.error("Failed to fetch workflow tools:", listingResponse.status);

    return {};
  }

  const toolsByGroup: Record<string, ByteChefToolI[]> = await listingResponse.json();
  const allTools = Object.values(toolsByGroup).flat();

  return Object.fromEntries(
    allTools.map((byteChefTool) => {
      const toolName = byteChefTool.function.name;
      const parsedSchema = JSON.parse(byteChefTool.function.parameters) as JSONSchema7;

      return [
        toolName,
        defineTool({
          description: byteChefTool.function.description,
          execute: async (modelParameters: Record<string, unknown>) => {
            let responseStatus: number;
            let responseOk: boolean;
            let responseText: string;

            try {
              const executeResponse = await fetchImplementation(toolApiUrl, {
                body: JSON.stringify({ name: toolName, parameters: withFixedParameters(modelParameters) }),
                headers: {
                  Authorization: `Bearer ${jwtToken}`,
                  "Content-Type": "application/json",
                  "X-Environment": BYTECHEF_ENVIRONMENT,
                },
                method: "POST",
                signal: toolApiSignal(requestSignal),
              });

              responseOk = executeResponse.ok;
              responseStatus = executeResponse.status;
              responseText = await executeResponse.text();
            } catch (error) {
              if (requestSignal?.aborted) {
                throw error;
              }

              if (isTimeout(error)) {
                return { error: "The request to ByteChef timed out." };
              }

              throw error;
            }

            let output: unknown = null;

            if (responseText) {
              try {
                output = JSON.parse(responseText);
              } catch {
                output = responseText;
              }
            }

            if (!responseOk) {
              throw new Error(`ByteChef answered ${responseStatus}: ${JSON.stringify(output, null, 2)}`);
            }

            return output;
          },
          inputSchema: jsonSchema<Record<string, unknown>>(stripFixedParameters(parsedSchema)),
        }),
      ];
    })
  );
}
