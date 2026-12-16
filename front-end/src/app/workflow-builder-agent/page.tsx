"use client";

import { Card } from "@/components/ui/card";
import { ByteChefAgentChat } from "@/components/workflow-builder-agent/bytechef-agent-chat";
import { LocalAgentThread } from "@/components/workflow-builder-agent/local-agent-thread";
import { type AgentModeType, ModeToggle } from "@/components/workflow-builder-agent/mode-toggle";
import { ResultsFeed } from "@/components/workflow-builder-agent/results-feed";
import { SetupCard } from "@/components/workflow-builder-agent/setup-card";
import { WorkflowsPanel } from "@/components/workflow-builder-agent/workflows-panel";
import { useCallback, useState } from "react";

const MODE_NOTES: Record<AgentModeType, string> = {
  bytechef: "Each message starts a new run, and only the final reply comes back.",
  local: "Replies stream in, and you see each tool call.",
};

export default function WorkflowBuilderAgentPage() {
  const [mode, setMode] = useState<AgentModeType>("bytechef");
  const [workflowsRefreshKey, setWorkflowsRefreshKey] = useState(0);

  const refreshWorkflows = useCallback(() => setWorkflowsRefreshKey((currentKey) => currentKey + 1), []);

  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Build with Your Own Agent</h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Your agent takes the request and has ByteChef build and manage the workflows.
        </p>
      </div>

      <div className="flex flex-col items-start gap-2">
        <ModeToggle mode={mode} onModeChange={setMode} />

        <p className="text-sm text-muted-foreground">
          Same agent, same tools. Choose where it runs. {MODE_NOTES[mode]}
        </p>
      </div>

      <SetupCard mode={mode} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="h-[calc(100vh-12rem)] min-h-[32rem] overflow-hidden">
          {mode === "bytechef" ? (
            <ByteChefAgentChat key="bytechef" onAgentReply={refreshWorkflows} />
          ) : (
            <LocalAgentThread key="local" onAgentReply={refreshWorkflows} />
          )}
        </Card>

        <div className="flex flex-col gap-6">
          <WorkflowsPanel refreshKey={workflowsRefreshKey} />

          <ResultsFeed />
        </div>
      </div>
    </div>
  );
}
