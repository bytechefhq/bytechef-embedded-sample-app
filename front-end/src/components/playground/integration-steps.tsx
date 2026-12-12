"use client";

import { errorMessage, formatBody } from "@/components/code-playground/response-text";
import { WorkflowUuidList } from "@/components/playground/workflow-uuid-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BYTECHEF_APP_BASE_URL } from "@/lib/config";
import { cn } from "@/lib/utils";
import { ArrowRightIcon, Loader2Icon, RefreshCwIcon } from "lucide-react";
import Link from "next/link";
import { ReactNode, useCallback, useEffect, useState } from "react";
import ReactSVG from "react-inlinesvg";

// The steps both Integration Playground tabs share once an integration exists in ByteChef: pick it, have the connected
// user connect it, then enable one of its workflows on their instance and run it through its request trigger.

const exampleRunBody = {
  maxResults: 5,
};

export interface IntegrationI {
  componentName?: string;
  description?: string;
  icon?: string;
  id?: number;
  integrationInstances?: IntegrationInstanceI[];
  integrationVersion?: number;
  name?: string;
  title?: string;
  workflows?: IntegrationWorkflowI[];
}

interface IntegrationInstanceI {
  id?: number;
  workflows?: IntegrationInstanceWorkflowI[];
}

interface IntegrationInstanceWorkflowI {
  enabled?: boolean;
  workflowUuid?: string;
}

interface IntegrationWorkflowI {
  label?: string;
  workflowUuid?: string;
}

type ActionType = "enable" | "run";

interface UseIntegrationStepsOptions {
  // Shown under Run while no workflow is selected, e.g. "Deploy the integration and select a workflow before running it."
  noWorkflowHint: string;
  pickIntegration: (integrations: IntegrationI[]) => IntegrationI | undefined;
}

export function useIntegrationSteps({ noWorkflowHint, pickIntegration }: UseIntegrationStepsOptions) {
  const [error, setError] = useState<string | null>(null);
  const [integrationDetail, setIntegrationDetail] = useState<IntegrationI | null>(null);
  const [integrations, setIntegrations] = useState<IntegrationI[]>([]);
  const [integrationsError, setIntegrationsError] = useState<string | null>(null);
  const [integrationsLoading, setIntegrationsLoading] = useState(false);
  const [pendingAction, setPendingAction] = useState<ActionType | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [runBodyJson, setRunBodyJson] = useState(JSON.stringify(exampleRunBody, null, 2));
  const [workflowUuid, setWorkflowUuid] = useState("");

  const loadIntegrations = useCallback(async () => {
    setIntegrationsLoading(true);
    setIntegrationsError(null);

    try {
      const response = await fetch("/api/integrations");

      const text = await response.text();

      if (!response.ok) {
        setIntegrationsError(errorMessage(text, response.status));

        return;
      }

      setIntegrations((text ? JSON.parse(text) : []) as IntegrationI[]);
    } catch (loadError) {
      setIntegrationsError(loadError instanceof Error ? loadError.message : "Could not load integrations");
    } finally {
      setIntegrationsLoading(false);
    }
  }, []);

  const selectedIntegration = pickIntegration(integrations);

  const selectedIntegrationId = selectedIntegration?.id;

  // GET /integrations lists integrations without their workflows; GET /integrations/{id} has them, plus the connected
  // user's instances and which workflows are enabled on them.
  const loadIntegrationDetail = useCallback(async () => {
    if (selectedIntegrationId === undefined) {
      setIntegrationDetail(null);

      return;
    }

    try {
      const response = await fetch(`/api/integrations/${selectedIntegrationId}`);

      const text = await response.text();

      setIntegrationDetail(response.ok && text ? (JSON.parse(text) as IntegrationI) : null);
    } catch {
      setIntegrationDetail(null);
    }
  }, [selectedIntegrationId]);

  // The connected user's instance of the selected integration: it exists once they have connected it.
  const integrationInstance = integrationDetail?.integrationInstances?.[0];

  const workflows = (integrationDetail?.workflows ?? [])
    .filter((workflow) => workflow.workflowUuid)
    .map((workflow) => ({ label: workflow.label, workflowUuid: workflow.workflowUuid! }));

  const selectedWorkflowUuid = workflows.some((workflow) => workflow.workflowUuid === workflowUuid)
    ? workflowUuid
    : (workflows[0]?.workflowUuid ?? "");

  const perform = async (action: ActionType) => {
    setResult(null);
    setError(null);

    if (!selectedWorkflowUuid) {
      setError(noWorkflowHint);

      return;
    }

    setPendingAction(action);

    const encodedUuid = encodeURIComponent(selectedWorkflowUuid);

    try {
      if (action === "enable") {
        if (!integrationInstance?.id) {
          throw new Error("Connect the integration on the Integrations page first.");
        }

        const response = await fetch(
          `/api/integration-instances/${integrationInstance.id}/workflows/${encodedUuid}/enable`,
          { method: "POST" }
        );

        const text = await response.text();

        if (!response.ok) {
          throw new Error(errorMessage(text, response.status));
        }

        setResult(formatBody(text) || "Enabled. Run it below.");

        await loadIntegrations();
      } else {
        const body = runBodyJson.trim() ? JSON.stringify(JSON.parse(runBodyJson)) : undefined;

        const response = await fetch(`/api/request/${encodedUuid}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        });

        const text = await response.text();

        if (!response.ok) {
          throw new Error(errorMessage(text, response.status));
        }

        setResult(formatBody(text) || `Run succeeded (HTTP ${response.status})`);
      }
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Request failed");
    } finally {
      setPendingAction(null);
    }
  };

  useEffect(() => {
    loadIntegrations();
  }, [loadIntegrations]);

  useEffect(() => {
    loadIntegrationDetail();
  }, [integrations, loadIntegrationDetail]);

  return {
    error,
    integrationInstance,
    integrations,
    integrationsError,
    integrationsLoading,
    loadIntegrations,
    noWorkflowHint,
    pendingAction,
    perform,
    result,
    runBodyJson,
    selectedIntegration,
    selectedWorkflowUuid,
    setRunBodyJson,
    setWorkflowUuid,
    workflows,
  };
}

export type IntegrationStepsType = ReturnType<typeof useIntegrationSteps>;

interface IntegrationListCardProps {
  description: ReactNode;
  // Shown when integrations are listed but none is selected.
  noSelectionHint: ReactNode;
  // Rows become buttons that select the integration when given.
  onSelect?: (integration: IntegrationI) => void;
  selectedLabel: string;
  steps: IntegrationStepsType;
  title: string;
}

export function IntegrationListCard({
  description,
  noSelectionHint,
  onSelect,
  selectedLabel,
  steps,
  title,
}: IntegrationListCardProps) {
  const { integrations, integrationsError, integrationsLoading, loadIntegrations, selectedIntegration } = steps;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <CardTitle>{title}</CardTitle>

          <CardDescription>{description}</CardDescription>
        </div>

        <Button disabled={integrationsLoading} onClick={loadIntegrations} size="sm" type="button" variant="outline">
          <RefreshCwIcon className="mr-2 size-4" />
          Refresh
        </Button>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {integrationsError && (
          <pre className="overflow-auto whitespace-pre-wrap rounded-md bg-red-50 p-4 text-sm text-red-700">
            {integrationsError}
          </pre>
        )}

        {!integrationsError && integrations.length === 0 && (
          <p className="text-sm text-muted-foreground">
            {integrationsLoading ? "Loading..." : "No integrations are enabled in this environment yet."}
          </p>
        )}

        {!integrationsError && integrations.length > 0 && !selectedIntegration && (
          <p className="text-sm text-muted-foreground">{noSelectionHint}</p>
        )}

        {integrations.length > 0 && (
          <ul className="divide-y rounded-md border">
            {integrations.map((integration) => {
              const selected = selectedIntegration !== undefined && integration.id === selectedIntegration.id;

              const summary = (
                <div className="flex min-w-0 items-center gap-3">
                  {integration.icon && <ReactSVG className="size-8 shrink-0" src={integration.icon} />}

                  <div className="flex min-w-0 flex-col">
                    <span className="text-sm font-medium">
                      {integration.title || integration.name || integration.componentName}

                      {selected && <span className="ml-2 text-xs font-normal text-green-700">{selectedLabel}</span>}
                    </span>

                    <span className="truncate text-xs text-muted-foreground">
                      <code>{integration.componentName}</code>
                      {integration.integrationVersion !== undefined && ` · version ${integration.integrationVersion}`}
                      {` · ${integration.integrationInstances?.length ? "connected" : "not connected"}`}
                    </span>
                  </div>
                </div>
              );

              return (
                <li
                  className={cn(
                    "flex items-center justify-between gap-4 px-4 py-3",
                    selected && "bg-green-50 ring-1 ring-inset ring-green-300"
                  )}
                  key={integration.id}
                >
                  {onSelect ? (
                    <button
                      aria-pressed={selected}
                      className="flex min-w-0 flex-1 text-left"
                      onClick={() => onSelect(integration)}
                      type="button"
                    >
                      {summary}
                    </button>
                  ) : (
                    summary
                  )}

                  {selected && (
                    <Link className={buttonVariants({ size: "sm", variant: "outline" })} href="/integrations">
                      Connect on Integrations
                      <ArrowRightIcon className="ml-2 size-4" />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

interface EnableAndRunCardsProps {
  // Shown in the Result card before any action, e.g. "Deploy, connect and enable, then run the workflow."
  idleHint: string;
  // Shown while the selected integration has no workflows to list.
  noWorkflowsHint: string;
  steps: IntegrationStepsType;
}

export function EnableAndRunCards({ idleHint, noWorkflowsHint, steps }: EnableAndRunCardsProps) {
  const {
    error,
    integrationInstance,
    noWorkflowHint,
    pendingAction,
    perform,
    result,
    runBodyJson,
    selectedIntegration,
    selectedWorkflowUuid,
    setRunBodyJson,
    setWorkflowUuid,
    workflows,
  } = steps;

  const busy = pendingAction !== null;

  const runBlockedReason = runBlockedMessage(integrationInstance, selectedWorkflowUuid, noWorkflowHint);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>3. Enable and Run</CardTitle>

          <CardDescription>
            Enables the selected workflow on the connected user&rsquo;s integration instance with{" "}
            <code>POST /api/embedded/v1/integration-instances/{"{id}"}/workflows/{"{workflowUuid}"}/enable</code>, then
            runs it through its request trigger. A workflow started by a Gmail trigger needs no call: once enabled it runs
            whenever an email arrives.
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          {workflows.length === 0 && <p className="text-sm text-muted-foreground">{noWorkflowsHint}</p>}

          {workflows.length > 0 && (
            <WorkflowUuidList
              onSelect={setWorkflowUuid}
              renderActions={(workflow) => (
                <span className="text-xs text-muted-foreground">
                  {instanceWorkflowStatus(integrationInstance, workflow.workflowUuid)}
                </span>
              )}
              selectedWorkflowUuid={selectedWorkflowUuid}
              workflows={workflows}
            />
          )}

          <div className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Webhook URL</span>

            <code className="break-all rounded-md bg-muted p-2 text-xs">
              {selectedWorkflowUuid
                ? `POST ${BYTECHEF_APP_BASE_URL}/api/embedded/v1/workflows/${selectedWorkflowUuid}`
                : noWorkflowsHint}
            </code>

            <span className="text-xs text-muted-foreground">Called with the connected user&rsquo;s JWT.</span>
          </div>

          <ActionButton
            action="enable"
            disabled={busy || !selectedWorkflowUuid || !integrationInstance}
            onClick={perform}
            pendingAction={pendingAction}
          />

          {selectedIntegration && !integrationInstance && (
            <p className="text-sm text-muted-foreground">
              Connect the integration on the{" "}
              <Link className="font-medium underline" href="/integrations">
                Integrations
              </Link>{" "}
              page first.
            </p>
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor="integrationRunBodyJson">Run body (JSON, optional)</Label>

            <Textarea
              className="font-mono text-sm"
              id="integrationRunBodyJson"
              onChange={(event) => setRunBodyJson(event.target.value)}
              rows={4}
              value={runBodyJson}
            />
          </div>

          <ActionButton
            action="run"
            disabled={busy || runBlockedReason !== null}
            onClick={perform}
            pendingAction={pendingAction}
          />

          {runBlockedReason && <p className="text-xs text-muted-foreground">{runBlockedReason}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Result</CardTitle>

          <CardDescription>The response of the last action appears here.</CardDescription>
        </CardHeader>

        <CardContent>
          {busy && <p className="text-sm text-muted-foreground">Working...</p>}

          {error && (
            <pre className="overflow-auto whitespace-pre-wrap rounded-md bg-red-50 p-4 text-sm text-red-700">
              {error}
            </pre>
          )}

          {result && <pre className="overflow-auto whitespace-pre-wrap rounded-md bg-muted p-4 text-sm">{result}</pre>}

          {!busy && !error && !result && <p className="text-sm text-muted-foreground">{idleHint}</p>}
        </CardContent>
      </Card>
    </div>
  );
}

interface ActionButtonProps {
  action: ActionType;
  disabled: boolean;
  onClick: (action: ActionType) => void;
  pendingAction: ActionType | null;
}

function ActionButton({ action, disabled, onClick, pendingAction }: ActionButtonProps) {
  return (
    <Button disabled={disabled} onClick={() => onClick(action)} type="button">
      {pendingAction === action && <Loader2Icon className="mr-2 size-4 animate-spin" />}
      {action === "enable" ? "Enable Workflow" : "Run Workflow"}
    </Button>
  );
}

function instanceWorkflowStatus(integrationInstance: IntegrationInstanceI | undefined, workflowUuid: string): string {
  if (!integrationInstance) {
    return "Not connected";
  }

  const instanceWorkflow = integrationInstance.workflows?.find((workflow) => workflow.workflowUuid === workflowUuid);

  return instanceWorkflow?.enabled ? "Enabled" : "Disabled";
}

function runBlockedMessage(
  integrationInstance: IntegrationInstanceI | undefined,
  workflowUuid: string,
  noWorkflowHint: string
): string | null {
  if (!workflowUuid) {
    return noWorkflowHint;
  }

  if (!integrationInstance) {
    return "Connect the integration before running it.";
  }

  if (instanceWorkflowStatus(integrationInstance, workflowUuid) !== "Enabled") {
    return "Enable the workflow before running it.";
  }

  return null;
}
