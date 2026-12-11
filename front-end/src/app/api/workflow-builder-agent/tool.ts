import { forwardToByteChef } from "@/app/api/automation/forward";
import { BYTECHEF_EXTERNAL_USER_ID } from "@/lib/config";
import { GROUP_WORKFLOWS_CACHE_MILLIS } from "@/lib/workflow-builder-agent/constants";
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

type ToolAnswerType = { body: unknown; status: number };

let cachedAnswer: { answer: ToolAnswerType; expiresAtMillis: number } | null = null;
let inFlightAnswer: Promise<ToolAnswerType> | null = null;

function isSuccess(answer: ToolAnswerType): boolean {
  return answer.status >= 200 && answer.status < 300;
}

export function listGroupWorkflows(): Promise<ToolAnswerType> {
  return callWorkflowTool("CONNECTEDUSERWORKFLOW_LIST_WORKFLOWS", { scope: "GROUP" });
}

export async function listGroupWorkflowsMemoised(nowMillis: () => number = Date.now): Promise<ToolAnswerType> {
  if (cachedAnswer && nowMillis() < cachedAnswer.expiresAtMillis) {
    return cachedAnswer.answer;
  }

  if (!inFlightAnswer) {
    inFlightAnswer = listGroupWorkflows()
      .then((answer) => {
        if (isSuccess(answer)) {
          cachedAnswer = { answer, expiresAtMillis: nowMillis() + GROUP_WORKFLOWS_CACHE_MILLIS };
        }

        return answer;
      })
      .finally(() => {
        inFlightAnswer = null;
      });
  }

  return inFlightAnswer;
}

export function resetGroupWorkflowsMemoForTests(): void {
  cachedAnswer = null;
  inFlightAnswer = null;
}
