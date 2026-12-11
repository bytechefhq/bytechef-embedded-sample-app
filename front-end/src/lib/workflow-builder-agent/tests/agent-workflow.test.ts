import { describe, expect, it } from "vitest";

import agentWorkflow from "@/lib/workflow-builder-agent/agent-workflow.json";
import { WORKFLOW_BUILDER_FINAL_STEP_TYPE, WORKFLOW_BUILDER_GROUP } from "@/lib/workflow-builder-agent/constants";
import { WORKFLOW_BUILDER_SYSTEM_PROMPT } from "@/lib/workflow-builder-agent/system-prompt";

interface WorkflowTaskI {
  clusterElements?: { tools?: WorkflowTaskI[] };
  name: string;
  parameters: Record<string, unknown>;
  type: string;
}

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

  it("agentWorkflowRepliesThroughSendReply", () => {
    const lastTask = tasks[tasks.length - 1];

    expect(lastTask.type).toBe("sampleApp/v1/sendReply");
    expect(lastTask.parameters).toEqual({ reply: "${agent_1}", requestId: "${trigger_1.body.requestId}" });
  });

  it("agentWorkflowUsesTheSharedSystemPrompt", () => {
    expect(agentTask?.parameters.systemPrompt).toBe(WORKFLOW_BUILDER_SYSTEM_PROMPT);
  });
});
