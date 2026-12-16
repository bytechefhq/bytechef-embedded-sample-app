"use client";

import type { ThreadGroupPart } from "@/components/assistant-ui/thread";
import { ToolGroupContent, ToolGroupRoot, ToolGroupTrigger } from "@/components/assistant-ui/tool-group";
import { ConnectAccountsCard } from "@/components/workflow-builder-agent/connect-accounts-card";
import { collectWrittenWorkflowUuids } from "@/lib/workflow-builder-agent/missing-accounts";
import { useAuiState } from "@assistant-ui/react";
import type { PropsWithChildren } from "react";

export function WorkflowToolGroup({ children, group }: PropsWithChildren<{ group: ThreadGroupPart }>) {
  const parts = useAuiState((state) => state.message.parts);

  const running = group.status.type === "running";

  const workflowUuids = running ? [] : collectWrittenWorkflowUuids(group.indices.map((index) => parts[index]));

  return (
    <>
      <ToolGroupRoot variant="ghost">
        <ToolGroupTrigger active={running} count={group.indices.length} />

        <ToolGroupContent>{children}</ToolGroupContent>
      </ToolGroupRoot>

      {workflowUuids.map((workflowUuid) => (
        <ConnectAccountsCard key={workflowUuid} workflowUuid={workflowUuid} />
      ))}
    </>
  );
}
