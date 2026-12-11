"use client";

import { PrepareWorkflowCard } from "@/components/playground/prepare-workflow-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import agentWorkflow from "@/lib/workflow-builder-agent/agent-workflow.json";
import { ChevronDownIcon } from "lucide-react";
import type { AgentModeType } from "./mode-toggle";

const AGENT_WORKFLOW_JSON = JSON.stringify(agentWorkflow, null, 2);

interface SetupCardPropsI {
  mode: AgentModeType;
}

function SharedSteps() {
  return (
    <>
      <li>
        In ByteChef, set <code>bytechef.ai.copilot.enabled=true</code> and configure a Copilot provider. The agent&apos;s
        workflow tools generate workflows with Copilot.
      </li>

      <li>
        Build the <code>sampleApp</code> component in <code>sample-app-component/</code> and upload its JAR to ByteChef
        as a custom component (see that folder&apos;s README).
      </li>

      <li>
        Create the demo user&apos;s <code>sampleApp</code> connection: the base URL of this app, reachable from
        ByteChef, and a signing secret of your choice.
      </li>

      <li>
        Put the same secret in <code>WORKFLOW_BUILDER_AGENT_SIGNING_SECRET</code> in <code>.env.local</code>, then
        restart <code>npm run dev</code>.
      </li>
    </>
  );
}

export function SetupCard({ mode }: SetupCardPropsI) {
  if (mode === "bytechef") {
    return (
      <PrepareWorkflowCard
        description="The agent runs as a workflow in ByteChef. This app starts it with your message and shows the reply it posts back."
        sampleWorkflowJson={AGENT_WORKFLOW_JSON}
        steps={
          <>
            <SharedSteps />

            <li>
              Copy the agent workflow below and import it into an admin Embedded project. Provide the model&apos;s LLM
              connection on the integration configuration, so the demo user needs no LLM key.
            </li>

            <li>
              Provision a reference to the agent workflow for the demo user with{" "}
              <code>{'{"connections": {"sampleApp": <the user\'s sampleApp connection id>}}'}</code>, then enable it.
            </li>

            <li>
              Put the reference&apos;s workflow UUID in <code>WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID</code> in{" "}
              <code>.env.local</code>, then restart <code>npm run dev</code>.
            </li>
          </>
        }
        title="Set up: Agent in ByteChef"
      />
    );
  }

  return (
    <Collapsible defaultOpen render={<Card />}>
      <CardHeader>
        <CardTitle>
          <CollapsibleTrigger className="group flex w-full items-center justify-between gap-4 text-left">
            Set up: Agent in this app
            <ChevronDownIcon className="size-5 shrink-0 text-muted-foreground transition-transform group-data-[panel-open]:rotate-180" />
          </CollapsibleTrigger>
        </CardTitle>

        <CardDescription>
          The agent runs in this app and calls the workflow tools through the Embedded Tool API. Building a workflow
          takes a while: each one is generated while the request waits.
        </CardDescription>
      </CardHeader>

      <CollapsibleContent>
        <CardContent>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <SharedSteps />

            <li>
              Set <code>ANTHROPIC_API_KEY</code> in <code>.env.local</code> for the agent&apos;s model.
            </li>
          </ol>
        </CardContent>
      </CollapsibleContent>
    </Collapsible>
  );
}
