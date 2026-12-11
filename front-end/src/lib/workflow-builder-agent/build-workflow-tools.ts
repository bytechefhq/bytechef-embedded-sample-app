import { tool as defineTool, jsonSchema, type JSONSchema7, type Tool } from "ai";

import { getToken } from "@/lib/api";
import { BYTECHEF_APP_BASE_URL, BYTECHEF_ENVIRONMENT, BYTECHEF_EXTERNAL_USER_ID } from "@/lib/config";
import {
  declaredPropertyNames,
  stripFixedParameters,
  withFixedParameters,
} from "@/lib/workflow-builder-agent/tool-shaping";

export const TOOL_API_TIMEOUT_MILLIS = 290_000;

export const UNCONFIRMED_TOKEN_ERROR =
  "This confirmationToken was not returned in an earlier turn of this chat, so the user has not confirmed it. Call " +
  "the tool without a confirmationToken, ask the user to confirm, and use the token only after the user says yes. If " +
  "a tool returned a confirmationToken before the user's latest message, use that token.";

const TIMEOUT_ERROR_NAMES = ["AbortError", "TimeoutError"];

interface BuildWorkflowToolsOptionsI {
  confirmationTokens?: ReadonlySet<string>;
  requestSignal?: AbortSignal;
}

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

export class WorkflowToolsUnavailableError extends Error {
  constructor(message: string) {
    super(message);

    this.name = "WorkflowToolsUnavailableError";
  }
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isByteChefTool(value: unknown): value is ByteChefToolI {
  const toolFunction = (value as { function?: { name?: unknown; parameters?: unknown } } | null)?.function;

  return typeof toolFunction?.name === "string" && typeof toolFunction.parameters === "string";
}

function isTimeout(error: unknown): boolean {
  return error instanceof Error && TIMEOUT_ERROR_NAMES.includes(error.name);
}

function isUnconfirmedToken(confirmationToken: unknown, confirmationTokens: ReadonlySet<string>): boolean {
  if (confirmationToken == null || confirmationToken === "") {
    return false;
  }

  return typeof confirmationToken !== "string" || !confirmationTokens.has(confirmationToken);
}

function toolApiSignal(requestSignal: AbortSignal | undefined): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(TOOL_API_TIMEOUT_MILLIS);

  return requestSignal ? AbortSignal.any([requestSignal, timeoutSignal]) : timeoutSignal;
}

async function listByteChefTools(
  fetchImplementation: typeof fetch,
  listingUrl: string,
  jwtToken: string,
  requestSignal: AbortSignal | undefined
): Promise<ByteChefToolI[]> {
  let listingResponse: Response;
  let toolsByGroup: unknown;

  try {
    listingResponse = await fetchImplementation(listingUrl, {
      headers: { Authorization: `Bearer ${jwtToken}`, "X-Environment": BYTECHEF_ENVIRONMENT },
      method: "GET",
      signal: toolApiSignal(requestSignal),
    });
  } catch (error) {
    throw new WorkflowToolsUnavailableError(
      `Could not reach ByteChef at ${BYTECHEF_APP_BASE_URL} to list the workflow tools: ${describeError(error)}`
    );
  }

  if (!listingResponse.ok) {
    throw new WorkflowToolsUnavailableError(
      `ByteChef answered ${listingResponse.status} when listing the workflow tools.`
    );
  }

  try {
    toolsByGroup = await listingResponse.json();
  } catch (error) {
    throw new WorkflowToolsUnavailableError(
      `ByteChef's list of workflow tools could not be read: ${describeError(error)}`
    );
  }

  if (!toolsByGroup || typeof toolsByGroup !== "object" || Array.isArray(toolsByGroup)) {
    throw new WorkflowToolsUnavailableError("ByteChef's list of workflow tools is not an object of tool lists.");
  }

  const listedTools: unknown[] = Object.values(toolsByGroup).flatMap((groupTools) =>
    Array.isArray(groupTools) ? groupTools : [groupTools]
  );

  if (!listedTools.length) {
    throw new WorkflowToolsUnavailableError(
      "ByteChef listed no connectedUserWorkflow tools. Check that the component is available in this environment."
    );
  }

  if (!listedTools.every(isByteChefTool)) {
    throw new WorkflowToolsUnavailableError("ByteChef listed a workflow tool without a name or parameter schema.");
  }

  return listedTools;
}

function parseParameterSchema(byteChefTool: ByteChefToolI): JSONSchema7 {
  try {
    return JSON.parse(byteChefTool.function.parameters) as JSONSchema7;
  } catch (error) {
    throw new WorkflowToolsUnavailableError(
      `The parameter schema of the workflow tool ${byteChefTool.function.name} is not valid JSON: ` +
        describeError(error)
    );
  }
}

export async function buildWorkflowTools(
  fetchImplementation: typeof fetch,
  { confirmationTokens = new Set<string>(), requestSignal }: BuildWorkflowToolsOptionsI = {}
): Promise<WorkflowToolsType> {
  let jwtToken: string;

  try {
    jwtToken = await getToken();
  } catch (error) {
    throw new WorkflowToolsUnavailableError(`Could not get a connected-user token: ${describeError(error)}`);
  }

  const toolApiUrl = `${BYTECHEF_APP_BASE_URL}/api/embedded/v1/${encodeURIComponent(BYTECHEF_EXTERNAL_USER_ID)}/tools`;

  const byteChefTools = await listByteChefTools(
    fetchImplementation,
    `${toolApiUrl}?components=connectedUserWorkflow`,
    jwtToken,
    requestSignal
  );

  return Object.fromEntries(
    byteChefTools.map((byteChefTool) => {
      const toolName = byteChefTool.function.name;
      const parsedSchema = parseParameterSchema(byteChefTool);
      const toolPropertyNames = declaredPropertyNames(parsedSchema);

      return [
        toolName,
        defineTool({
          description: byteChefTool.function.description,
          execute: async (modelParameters: Record<string, unknown>) => {
            if (isUnconfirmedToken(modelParameters.confirmationToken, confirmationTokens)) {
              return { error: UNCONFIRMED_TOKEN_ERROR };
            }

            let responseStatus: number;
            let responseOk: boolean;
            let responseText: string;

            try {
              const executeResponse = await fetchImplementation(toolApiUrl, {
                body: JSON.stringify({
                  name: toolName,
                  parameters: withFixedParameters(modelParameters, toolPropertyNames),
                }),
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
