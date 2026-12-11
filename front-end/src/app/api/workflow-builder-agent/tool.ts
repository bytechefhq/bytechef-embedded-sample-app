import { forwardToByteChef } from "@/app/api/automation/forward";
import { BYTECHEF_EXTERNAL_USER_ID } from "@/lib/config";
import { GROUP_WORKFLOWS_CACHE_MILLIS } from "@/lib/workflow-builder-agent/constants";
import { withFixedParameters } from "@/lib/workflow-builder-agent/tool-shaping";

const LIST_WORKFLOWS_TOOL_NAME = "CONNECTEDUSERWORKFLOW_LIST_WORKFLOWS";

const LIST_WORKFLOWS_PROPERTY_NAMES = ["group", "scope"];

const WORKFLOW_TARGET_PROPERTY_NAMES = ["finalStepType", "group"];

function toolPropertyNames(toolName: string): string[] {
  return toolName === LIST_WORKFLOWS_TOOL_NAME ? LIST_WORKFLOWS_PROPERTY_NAMES : WORKFLOW_TARGET_PROPERTY_NAMES;
}

export async function callWorkflowTool(
  toolName: string,
  parameters: Record<string, unknown>
): Promise<{ body: unknown; status: number }> {
  const response = await forwardToByteChef(
    "POST",
    `/${encodeURIComponent(BYTECHEF_EXTERNAL_USER_ID)}/tools`,
    JSON.stringify({ name: toolName, parameters: withFixedParameters(parameters, toolPropertyNames(toolName)) })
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

type ToolAnswerType = { body: unknown; status: number };

let cachedAnswer: { answer: ToolAnswerType; expiresAtMillis: number } | null = null;
let inFlightAnswer: Promise<ToolAnswerType> | null = null;

function isSuccess(answer: ToolAnswerType): boolean {
  return answer.status >= 200 && answer.status < 300;
}

export function listGroupWorkflows(): Promise<ToolAnswerType> {
  return callWorkflowTool(LIST_WORKFLOWS_TOOL_NAME, {});
}

function fetchAndMemoise(nowMillis: () => number): Promise<ToolAnswerType> {
  const fetching = listGroupWorkflows()
    .then((answer) => {
      if (isSuccess(answer)) {
        cachedAnswer = { answer, expiresAtMillis: nowMillis() + GROUP_WORKFLOWS_CACHE_MILLIS };
      }

      return answer;
    })
    .finally(() => {
      if (inFlightAnswer === fetching) {
        inFlightAnswer = null;
      }
    });

  inFlightAnswer = fetching;

  return fetching;
}

export async function listGroupWorkflowsMemoised(
  nowMillis: () => number = Date.now
): Promise<{ answer: ToolAnswerType; memoised: boolean }> {
  if (cachedAnswer && nowMillis() < cachedAnswer.expiresAtMillis) {
    return { answer: cachedAnswer.answer, memoised: true };
  }

  return { answer: await (inFlightAnswer ?? fetchAndMemoise(nowMillis)), memoised: false };
}

export function refreshGroupWorkflows(nowMillis: () => number = Date.now): Promise<ToolAnswerType> {
  return fetchAndMemoise(nowMillis);
}

export function resetGroupWorkflowsMemoForTests(): void {
  cachedAnswer = null;
  inFlightAnswer = null;
}
