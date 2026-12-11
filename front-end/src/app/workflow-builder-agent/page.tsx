"use client";

import { Card } from "@/components/ui/card";
import { ByteChefAgentChat } from "@/components/workflow-builder-agent/bytechef-agent-chat";
import { LocalAgentThread } from "@/components/workflow-builder-agent/local-agent-thread";
import { type AgentModeType, ModeToggle } from "@/components/workflow-builder-agent/mode-toggle";
import { ResultsFeed } from "@/components/workflow-builder-agent/results-feed";
import { SetupCard } from "@/components/workflow-builder-agent/setup-card";
import { WorkflowsPanel } from "@/components/workflow-builder-agent/workflows-panel";
import { useCallback, useState } from "react";

export default function WorkflowBuilderAgentPage() {
  const [mode, setMode] = useState<AgentModeType>("bytechef");
  const [workflowsRefreshKey, setWorkflowsRefreshKey] = useState(0);

  const refreshWorkflows = useCallback(() => setWorkflowsRefreshKey((currentKey) => currentKey + 1), []);

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Workflow Builder Agent</h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Describe a workflow in plain words; the agent builds it for the connected user and its results show up here.
          </p>
        </div>

        <ModeToggle mode={mode} onModeChange={setMode} />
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
