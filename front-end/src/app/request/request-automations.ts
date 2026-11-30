export interface ConnectedUserWorkflowI {
  automationUuid?: string | null;
  components?: { name?: string }[];
  dangling?: boolean;
  enabled?: boolean;
  kind?: "COPY" | "REFERENCE";
  label?: string;
  workflowUuid?: string;
}

export interface RequestAutomationI {
  enabled: boolean;
  kind: "COPY" | "REFERENCE";
  label?: string;
  workflowUuid: string;
}

// The request trigger endpoint runs a copy by its own workflow UUID and a reference by the UUID of the automation it
// points at, so each kind is listed under the UUID that endpoint accepts.
export function toRequestAutomations(workflows: ConnectedUserWorkflowI[]): RequestAutomationI[] {
  const automations: RequestAutomationI[] = [];

  for (const workflow of workflows) {
    const hasRequestTrigger = (workflow.components ?? []).some((component) => component.name === "request");

    if (workflow.dangling || !hasRequestTrigger) {
      continue;
    }

    const kind: RequestAutomationI["kind"] = workflow.kind === "REFERENCE" ? "REFERENCE" : "COPY";
    const workflowUuid = kind === "REFERENCE" ? workflow.automationUuid : workflow.workflowUuid;

    if (workflowUuid) {
      automations.push({ enabled: workflow.enabled ?? false, kind, label: workflow.label, workflowUuid });
    }
  }

  return automations;
}
