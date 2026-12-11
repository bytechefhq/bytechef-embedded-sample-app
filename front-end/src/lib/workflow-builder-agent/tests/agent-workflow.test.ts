import { describe, expect, it } from "vitest";

import agentWorkflow from "@/lib/workflow-builder-agent/agent-workflow.json";
import {
  WORKFLOW_BUILDER_FINAL_STEP_TYPE,
  WORKFLOW_BUILDER_GROUP,
  WORKFLOW_BUILDER_SCOPE,
} from "@/lib/workflow-builder-agent/constants";
import { WORKFLOW_BUILDER_SYSTEM_PROMPT } from "@/lib/workflow-builder-agent/system-prompt";

interface WorkflowTaskI {
  clusterElements?: { tools?: WorkflowTaskI[] };
  name: string;
  parameters: Record<string, unknown>;
  type: string;
}

const TOOL_NAME_PATTERN = /\b[a-z]+Workflows?(?:Now)?\b/g;

const TOOLS_WITHOUT_FINAL_STEP_TYPE = ["connectedUserWorkflow/v1/listWorkflows"];

const tasks = agentWorkflow.tasks as WorkflowTaskI[];

const agentTask = tasks.find((task) => task.type === "aiAgent/v1/chat");

const workflowTools = (agentTask?.clusterElements?.tools ?? []).filter((tool) =>
  tool.type.startsWith("connectedUserWorkflow/v1/")
);

describe("agent workflow", () => {
  it("agentWorkflowFixesTheTargetOnEveryTool", () => {
    expect(workflowTools).toHaveLength(7);

    for (const tool of workflowTools) {
      expect(tool.parameters.group).toBe(WORKFLOW_BUILDER_GROUP);

      if (TOOLS_WITHOUT_FINAL_STEP_TYPE.includes(tool.type)) {
        expect(tool.parameters.finalStepType).toBeUndefined();
      } else {
        expect(tool.parameters.finalStepType).toBe(WORKFLOW_BUILDER_FINAL_STEP_TYPE);
      }
    }
  });

  it("agentWorkflowPinsTheListScopeToGroup", () => {
    const listTool = workflowTools.find((tool) => tool.type === "connectedUserWorkflow/v1/listWorkflows");

    expect(listTool?.parameters.scope).toBe(WORKFLOW_BUILDER_SCOPE);
    expect(WORKFLOW_BUILDER_SCOPE).toBe("GROUP");
  });

  it("agentWorkflowRepliesThroughSendReply", () => {
    const lastTask = tasks[tasks.length - 1];

    expect(lastTask.type).toBe("sampleApp/v1/sendReply");
    expect(lastTask.parameters).toEqual({ reply: "${agent_1}", requestId: "${trigger_1.body.requestId}" });
  });

  it("agentWorkflowNamesEveryToolAfterItsAction", () => {
    for (const tool of workflowTools) {
      expect(tool.parameters.toolName).toBe(tool.type.split("/").pop());
      expect(typeof tool.parameters.toolDescription).toBe("string");
      expect(String(tool.parameters.toolDescription).length).toBeGreaterThan(0);
    }
  });

  it("agentWorkflowMentionsOnlyToolNamesItDefines", () => {
    const toolNames = workflowTools.map((tool) => tool.parameters.toolName);
    const agentText = [
      WORKFLOW_BUILDER_SYSTEM_PROMPT,
      ...workflowTools.flatMap((tool) => Object.values(tool.parameters).map(String)),
    ].join("\n");
    const mentionedToolNames = new Set(agentText.match(TOOL_NAME_PATTERN) ?? []);

    expect(mentionedToolNames.size).toBeGreaterThan(0);

    for (const mentionedToolName of mentionedToolNames) {
      expect(toolNames).toContain(mentionedToolName);
    }
  });

  it("agentWorkflowUsesTheSharedSystemPrompt", () => {
    expect(agentTask?.parameters.systemPrompt).toBe(WORKFLOW_BUILDER_SYSTEM_PROMPT);
  });
});
