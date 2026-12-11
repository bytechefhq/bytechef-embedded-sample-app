import { frontendTools } from "@assistant-ui/react-ai-sdk";
import { convertToModelMessages, type JSONSchema7, stepCountIs, streamText, type UIMessage } from "ai";
import { NextResponse } from "next/server";

import { getChatModel } from "@/lib/chat-model";
import { buildWorkflowTools, WorkflowToolsUnavailableError } from "@/lib/workflow-builder-agent/build-workflow-tools";
import { collectEarlierTurnConfirmationTokens } from "@/lib/workflow-builder-agent/confirmation-tokens";
import { rejectNonJsonContentType } from "@/lib/workflow-builder-agent/json-content-type";
import { LOCAL_WORKFLOW_BUILDER_SYSTEM_PROMPT } from "@/lib/workflow-builder-agent/system-prompt";

export const maxDuration = 300;

type ClientToolsType = Record<string, { description?: string; parameters: JSONSchema7 }>;

export async function POST(request: Request) {
  const contentTypeRejection = rejectNonJsonContentType(request);

  if (contentTypeRejection) {
    return contentTypeRejection;
  }

  let payload: { messages?: unknown; tools?: unknown };

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Body is not valid JSON" }, { status: 400 });
  }

  const { messages, tools: clientTools } = payload ?? {};

  if (!Array.isArray(messages) || (clientTools != null && typeof clientTools !== "object")) {
    return NextResponse.json({ error: "messages is a required list and tools an optional object" }, { status: 400 });
  }

  let tools: Awaited<ReturnType<typeof buildWorkflowTools>>;

  try {
    tools = await buildWorkflowTools(fetch, {
      confirmationTokens: collectEarlierTurnConfirmationTokens(messages),
      requestSignal: request.signal,
    });
  } catch (error) {
    if (error instanceof WorkflowToolsUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 502 });
    }

    throw error;
  }

  const result = streamText({
    abortSignal: request.signal,
    messages: await convertToModelMessages(messages as UIMessage[]),
    model: getChatModel(),
    stopWhen: stepCountIs(8),
    system: LOCAL_WORKFLOW_BUILDER_SYSTEM_PROMPT,
    toolChoice: "auto",
    tools: {
      ...tools,
      ...frontendTools((clientTools as ClientToolsType | undefined) ?? {}),
    },
  });

  return result.toUIMessageStreamResponse();
}
