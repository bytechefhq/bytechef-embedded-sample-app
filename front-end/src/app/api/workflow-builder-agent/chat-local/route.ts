import { frontendTools } from "@assistant-ui/react-ai-sdk";
import { convertToModelMessages, stepCountIs, streamText, type JSONSchema7, type UIMessage } from "ai";

import { getChatModel } from "@/lib/chat-model";
import { buildWorkflowTools } from "@/lib/workflow-builder-agent/build-workflow-tools";
import { WORKFLOW_BUILDER_SYSTEM_PROMPT } from "@/lib/workflow-builder-agent/system-prompt";

export const maxDuration = 300;

export async function POST(request: Request) {
  const {
    messages,
    tools: clientTools,
  }: {
    messages: UIMessage[];
    tools?: Record<string, { description?: string; parameters: JSONSchema7 }>;
  } = await request.json();

  const tools = await buildWorkflowTools(fetch);

  const result = streamText({
    messages: await convertToModelMessages(messages),
    model: getChatModel(),
    stopWhen: stepCountIs(8),
    system: WORKFLOW_BUILDER_SYSTEM_PROMPT,
    toolChoice: "auto",
    tools: {
      ...tools,
      ...frontendTools(clientTools ?? {}),
    },
  });

  return result.toUIMessageStreamResponse();
}
