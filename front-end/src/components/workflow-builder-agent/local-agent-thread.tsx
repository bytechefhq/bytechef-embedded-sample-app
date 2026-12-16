"use client";

import { Thread, type ThreadComponents } from "@/components/assistant-ui/thread";
import { WorkflowToolGroup } from "@/components/workflow-builder-agent/workflow-tool-group";
import { useChatRuntime } from "@assistant-ui/react-ai-sdk";
import { AssistantRuntimeProvider, type SuggestionConfig, Suggestions, useAui } from "@assistant-ui/react";
import { DefaultChatTransport } from "ai";
import { useRef } from "react";

const SUGGESTIONS: SuggestionConfig[] = [
  {
    label: "in Zagreb",
    prompt: "Every morning at 8, send me the weather forecast for Zagreb",
    title: "Send the weather every morning",
  },
  {
    label: "from this playground",
    prompt: "List my workflows",
    title: "List my workflows",
  },
];

const THREAD_COMPONENTS: ThreadComponents = { ToolGroup: WorkflowToolGroup };

interface LocalAgentThreadPropsI {
  onAgentReply: () => void;
}

export function LocalAgentThread({ onAgentReply }: LocalAgentThreadPropsI) {
  const onAgentReplyRef = useRef(onAgentReply);

  onAgentReplyRef.current = onAgentReply;

  const runtime = useChatRuntime({
    onFinish: () => onAgentReplyRef.current(),
    transport: new DefaultChatTransport({ api: "/api/workflow-builder-agent/chat-local" }),
  });

  const aui = useAui({ suggestions: Suggestions(SUGGESTIONS) }, { parent: null });

  return (
    <AssistantRuntimeProvider aui={aui} runtime={runtime}>
      <div className="flex h-full flex-col">
        <Thread components={THREAD_COMPONENTS} />
      </div>
    </AssistantRuntimeProvider>
  );
}
