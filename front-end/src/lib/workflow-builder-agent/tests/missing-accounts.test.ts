import { describe, expect, it, vi } from "vitest";

import type { AutomationProjectComponent, Workflow } from "@/lib/api";
import { collectWrittenWorkflowUuids, fetchWorkflowAccounts } from "@/lib/workflow-builder-agent/missing-accounts";

function component(overrides: Partial<AutomationProjectComponent>): AutomationProjectComponent {
  return { connectionRequired: true, icon: "", integrationId: 7, name: "slack", title: "Slack", ...overrides };
}

function workflow(components: AutomationProjectComponent[], enabled = false): Workflow {
  return { components, description: "", enabled, label: "Report", name: "report", workflowUuid: "uuid-1" };
}

function toolCall(toolName: string, result: unknown) {
  return { result, toolName, type: "tool-call" };
}

describe("collectWrittenWorkflowUuids", () => {
  it("collects each created or updated workflow once", () => {
    const parts = [
      { text: "Building", type: "text" },
      toolCall("CONNECTEDUSERWORKFLOW_CREATE_WORKFLOW", { message: "Built", workflowUuid: "uuid-1" }),
      toolCall("CONNECTEDUSERWORKFLOW_UPDATE_WORKFLOW", { message: "Changed", workflowUuid: "uuid-1" }),
      toolCall("CONNECTEDUSERWORKFLOW_UPDATE_WORKFLOW", { message: "Changed", workflowUuid: "uuid-2" }),
    ];

    expect(collectWrittenWorkflowUuids(parts)).toEqual(["uuid-1", "uuid-2"]);
  });

  it("ignores other tools, running calls and failed calls", () => {
    const parts = [
      toolCall("CONNECTEDUSERWORKFLOW_DELETE_WORKFLOW", { workflowUuid: "uuid-1" }),
      toolCall("CONNECTEDUSERWORKFLOW_CREATE_WORKFLOW", undefined),
      toolCall("CONNECTEDUSERWORKFLOW_CREATE_WORKFLOW", { error: "The request to ByteChef timed out." }),
      toolCall("CONNECTEDUSERWORKFLOW_CREATE_WORKFLOW", "ByteChef answered 500"),
      null,
    ];

    expect(collectWrittenWorkflowUuids(parts)).toEqual([]);
  });
});

describe("fetchWorkflowAccounts", () => {
  it("tells connected accounts from missing ones", async () => {
    const fetchComponentConnections = vi.fn(async (componentName: string) =>
      componentName === "slack" ? [{ id: 1, name: "Slack" }] : []
    );

    const workflowAccounts = await fetchWorkflowAccounts("uuid-1", {
      fetchComponentConnections,
      fetchIntegrations: async () => [],
      fetchWorkflows: async () => [
        workflow([component({}), component({ integrationId: 9, name: "googleMail", title: "Gmail" })]),
      ],
    });

    expect(workflowAccounts).toEqual({
      accounts: [
        { componentName: "slack", connected: true, integrationId: 7, title: "Slack" },
        { componentName: "googleMail", connected: false, integrationId: 9, title: "Gmail" },
      ],
      workflowEnabled: false,
    });
  });

  it("skips components that need no account or get one from the administrator", async () => {
    const fetchComponentConnections = vi.fn(async () => []);

    const workflowAccounts = await fetchWorkflowAccounts("uuid-1", {
      fetchComponentConnections,
      fetchIntegrations: async () => [],
      fetchWorkflows: async () => [
        workflow([component({ connectionRequired: false }), component({ provided: true })], true),
      ],
    });

    expect(workflowAccounts).toEqual({ accounts: [], workflowEnabled: true });
    expect(fetchComponentConnections).not.toHaveBeenCalled();
  });

  it("finds the integration by app name when the workflow does not name it, taking the lowest id", async () => {
    const { accounts } = await fetchWorkflowAccounts("uuid-1", {
      fetchComponentConnections: async () => [],
      fetchIntegrations: async () => [
        { componentName: "googleMail", id: 1060, name: "Gmail" },
        { componentName: "googleMail", id: 1053, name: "Gmail" },
        { componentName: "slack", id: 1055, name: "Slack" },
      ],
      fetchWorkflows: async () => [
        workflow([component({ integrationId: null, name: "googleMail", title: "Gmail" })]),
      ],
    });

    expect(accounts).toEqual([
      { componentName: "googleMail", connected: false, integrationId: 1053, title: "Gmail" },
    ]);
  });

  it("keeps an account without an integration, so the card can say it cannot be connected here", async () => {
    const { accounts } = await fetchWorkflowAccounts("uuid-1", {
      fetchComponentConnections: async () => [],
      fetchIntegrations: async () => [],
      fetchWorkflows: async () => [workflow([component({ integrationId: undefined, name: "sampleApp", title: "" })])],
    });

    expect(accounts).toEqual([
      { componentName: "sampleApp", connected: false, integrationId: null, title: "sampleApp" },
    ]);
  });

  it("returns no accounts for a workflow that no longer exists", async () => {
    const workflowAccounts = await fetchWorkflowAccounts("deleted", {
      fetchComponentConnections: async () => [],
      fetchIntegrations: async () => [],
      fetchWorkflows: async () => [workflow([component({})])],
    });

    expect(workflowAccounts).toEqual({ accounts: [], workflowEnabled: false });
  });
});
