"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { readHttpError } from "@/lib/trigger-api/http-error";
import { RefreshCwIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { twMerge } from "tailwind-merge";

const RECENT_RUN_COUNT = 5;

type WorkflowActionType = "delete" | "disable" | "enable" | "run";

interface WorkflowI {
  lastRunStatus: string | null;
  name: string;
  nextRun: string | null;
  status: string;
  workflowUuid: string;
}

interface WorkflowExecutionI {
  endDate?: string | null;
  error?: string | null;
  id: number;
  startDate?: string | null;
  status: string;
}

interface WorkflowRowPropsI {
  busy: boolean;
  onAction: (action: WorkflowActionType, workflow: WorkflowI) => void;
  refreshKey: number;
  workflow: WorkflowI;
}

interface WorkflowsPanelPropsI {
  refreshKey: number;
}

function readExecutions(body: unknown): WorkflowExecutionI[] {
  if (Array.isArray(body)) {
    return body;
  }

  if (body && typeof body === "object" && Array.isArray((body as { content?: unknown }).content)) {
    return (body as { content: WorkflowExecutionI[] }).content;
  }

  return [];
}

function readMessage(body: unknown): string | null {
  if (body && typeof body === "object" && typeof (body as { message?: unknown }).message === "string") {
    return (body as { message: string }).message;
  }

  return null;
}

function WorkflowRow({ busy, onAction, refreshKey, workflow }: WorkflowRowPropsI) {
  const [executions, setExecutions] = useState<WorkflowExecutionI[]>([]);
  const [executionsError, setExecutionsError] = useState<string | null>(null);

  const active = workflow.status === "ACTIVE";

  useEffect(() => {
    let cancelled = false;

    const loadExecutions = async () => {
      try {
        const response = await fetch(
          `/api/workflow-builder-agent/workflows/${encodeURIComponent(workflow.workflowUuid)}/executions`,
          { cache: "no-store" }
        );

        if (cancelled) {
          return;
        }

        if (!response.ok) {
          setExecutionsError(await readHttpError(response));

          return;
        }

        setExecutionsError(null);
        setExecutions(readExecutions(await response.json()).slice(0, RECENT_RUN_COUNT));
      } catch (error) {
        if (!cancelled) {
          setExecutionsError(error instanceof Error ? error.message : String(error));
        }
      }
    };

    loadExecutions();

    return () => {
      cancelled = true;
    };
  }, [refreshKey, workflow.workflowUuid]);

  return (
    <li className="flex flex-col gap-2 rounded-md border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">{workflow.name || workflow.workflowUuid}</span>

        <Badge variant={active ? "default" : "secondary"}>{active ? "active" : "paused"}</Badge>

        {workflow.nextRun && <span className="text-xs text-muted-foreground">next run {workflow.nextRun}</span>}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          disabled={busy}
          onClick={() => onAction(active ? "disable" : "enable", workflow)}
          size="sm"
          type="button"
          variant="outline"
        >
          {active ? "Pause" : "Enable"}
        </Button>

        <Button disabled={busy} onClick={() => onAction("run", workflow)} size="sm" type="button" variant="outline">
          Run now
        </Button>

        <Button
          disabled={busy}
          onClick={() => onAction("delete", workflow)}
          size="sm"
          type="button"
          variant="destructive"
        >
          Delete
        </Button>
      </div>

      <div className="flex flex-col gap-1 text-xs text-muted-foreground">
        {executionsError && <span className="text-red-600">Runs: {executionsError}</span>}

        {!executionsError && !executions.length && <span>No runs yet.</span>}

        {executions.map((execution) => (
          <span key={execution.id}>
            {execution.startDate ? new Date(execution.startDate).toLocaleString() : "not started"}:{" "}
            <span className={twMerge("text-foreground", execution.status === "FAILED" && "text-red-600")}>
              {execution.status.toLowerCase()}
            </span>
            {execution.error && ` (${execution.error})`}
          </span>
        ))}
      </div>
    </li>
  );
}

export function WorkflowsPanel({ refreshKey }: WorkflowsPanelPropsI) {
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [busyWorkflowUuid, setBusyWorkflowUuid] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [localRefreshKey, setLocalRefreshKey] = useState(0);
  const [workflows, setWorkflows] = useState<WorkflowI[]>([]);

  const combinedRefreshKey = refreshKey + localRefreshKey;

  const refresh = useCallback(() => setLocalRefreshKey((currentKey) => currentKey + 1), []);

  const runAction = async (action: WorkflowActionType, workflow: WorkflowI) => {
    if (action === "delete" && !window.confirm(`Delete "${workflow.name || workflow.workflowUuid}"?`)) {
      return;
    }

    setBusyWorkflowUuid(workflow.workflowUuid);
    setActionMessage(null);

    try {
      const response = await fetch("/api/workflow-builder-agent/workflows", {
        body: JSON.stringify({ action, workflowUuid: workflow.workflowUuid }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        setActionMessage(await readHttpError(response));

        return;
      }

      setActionMessage(readMessage(await response.json()));
    } catch (error) {
      setActionMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusyWorkflowUuid(null);

      refresh();
    }
  };

  useEffect(() => {
    let cancelled = false;

    const loadWorkflows = async () => {
      setLoading(true);

      try {
        const response = await fetch("/api/workflow-builder-agent/workflows", { cache: "no-store" });

        if (cancelled) {
          return;
        }

        if (!response.ok) {
          setListError(await readHttpError(response));
          setWorkflows([]);

          return;
        }

        const body: unknown = await response.json();

        if (!Array.isArray(body)) {
          setListError(JSON.stringify(body, null, 2));
          setWorkflows([]);

          return;
        }

        setListError(null);
        setWorkflows(body);
      } catch (error) {
        if (!cancelled) {
          setListError(error instanceof Error ? error.message : String(error));
          setWorkflows([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadWorkflows();

    return () => {
      cancelled = true;
    };
  }, [combinedRefreshKey]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="flex flex-col gap-1.5">
          <CardTitle>Your workflows</CardTitle>

          <CardDescription>Workflows the agent built in this playground.</CardDescription>
        </div>

        <Button disabled={loading} onClick={refresh} size="sm" type="button" variant="outline">
          <RefreshCwIcon className={twMerge("mr-2 size-4", loading && "animate-spin")} />
          Refresh
        </Button>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {actionMessage && <p className="rounded-md bg-muted p-2 text-sm">{actionMessage}</p>}

        {listError && <pre className="whitespace-pre-wrap text-sm text-red-600">{listError}</pre>}

        {!listError && !workflows.length && (
          <p className="text-sm text-muted-foreground">No workflows yet. Ask the agent to build one.</p>
        )}

        <ul className="flex flex-col gap-3">
          {workflows.map((workflow) => (
            <WorkflowRow
              busy={busyWorkflowUuid !== null}
              key={workflow.workflowUuid}
              onAction={runAction}
              refreshKey={combinedRefreshKey}
              workflow={workflow}
            />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
