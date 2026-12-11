import { MAX_RESULT_GROUPS, MAX_RESULTS } from "@/lib/workflow-builder-agent/constants";

export interface WorkflowResultI {
  group: string;
  receivedAt: string;
  result: string;
}

const globalStore = globalThis as typeof globalThis & {
  __workflowBuilderAgentResults?: Map<string, WorkflowResultI[]>;
};

function getResults(): Map<string, WorkflowResultI[]> {
  if (!globalStore.__workflowBuilderAgentResults) {
    globalStore.__workflowBuilderAgentResults = new Map();
  }

  return globalStore.__workflowBuilderAgentResults;
}

function dropLeastRecentGroups(results: Map<string, WorkflowResultI[]>): void {
  for (const group of results.keys()) {
    if (results.size <= MAX_RESULT_GROUPS) {
      return;
    }

    results.delete(group);
  }
}

export function recordResult(resultWithoutTimestamp: { group: string; result: string }): WorkflowResultI {
  const workflowResult: WorkflowResultI = { ...resultWithoutTimestamp, receivedAt: new Date().toISOString() };
  const results = getResults();
  const groupResults = results.get(workflowResult.group) ?? [];

  results.delete(workflowResult.group);
  results.set(workflowResult.group, [workflowResult, ...groupResults].slice(0, MAX_RESULTS));

  dropLeastRecentGroups(results);

  return workflowResult;
}

export function listResults(group: string): WorkflowResultI[] {
  return [...(getResults().get(group) ?? [])];
}

export function resetResultStoreForTests(): void {
  globalStore.__workflowBuilderAgentResults = undefined;
}
