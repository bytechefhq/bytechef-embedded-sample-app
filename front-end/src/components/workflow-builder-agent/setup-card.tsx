"use client";

import { PrepareWorkflowCard } from "@/components/playground/prepare-workflow-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { AgentModeType } from "@/components/workflow-builder-agent/mode-toggle";
import agentWorkflow from "@/lib/workflow-builder-agent/agent-workflow.json";
import { ChevronDownIcon } from "lucide-react";
import { twMerge } from "tailwind-merge";

const AGENT_WORKFLOW_JSON = JSON.stringify(agentWorkflow, null, 2);

const CREATE_CONNECTION_COMMAND = `TOKEN=$(curl -s -X POST http://localhost:3001/api/token \\
  -H 'Content-Type: application/json' \\
  -d '{"externalUserId":"1234567890","name":"John Doe"}' | jq -r .token)

curl -X POST http://localhost:8080/api/embedded/v1/components/sampleApp/connections \\
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -H 'X-Environment: DEVELOPMENT' \\
  -d '{"name":"Sample app","connectionVersion":1,"authorizationType":"CUSTOM",
    "parameters":{"baseUrl":"<this app, as ByteChef reaches it>","signingSecret":"whsec_<your secret>"}}'`;

const PROVISION_COMMAND = `curl -X POST http://localhost:3000/api/automation/<agent workflow uuid>/provision \\
  -H 'Content-Type: application/json' -d '{"connections":{"sampleApp":<connection id>}}'

curl http://localhost:3000/api/automation/workflows`;

interface SetupCardPropsI {
  mode: AgentModeType;
}

function SharedSteps() {
  return (
    <>
      <li>
        In ByteChef, set <code>bytechef.ai.copilot.enabled=true</code> and configure a Copilot provider. The
        agent&apos;s workflow tools generate workflows with Copilot.
      </li>

      <li>
        Build the <code>sampleApp</code> component in <code>sample-app-component/</code> and upload its JAR to ByteChef
        as a custom component (see that folder&apos;s README).
      </li>

      <li>
        Create the demo user&apos;s <code>sampleApp</code> connection. Get a token for the demo user from the sample
        back-end (<code>POST /api/token</code>), then call{" "}
        <code>POST /api/embedded/v1/components/sampleApp/connections</code> with it. The answer holds the
        connection <code>id</code>. Adjust the hosts, the environment and the external user id to your{" "}
        <code>.env.local</code>.
        <pre className="mt-2 overflow-x-auto rounded bg-muted p-2 text-xs">{CREATE_CONNECTION_COMMAND}</pre>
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
        description={
          "The agent runs as a workflow in ByteChef. " +
          "This app starts it with your message and shows the reply it posts back."
        }
        sampleWorkflowJson={AGENT_WORKFLOW_JSON}
        steps={
          <>
            <SharedSteps />

            <li>
              Copy the agent workflow below and import it into an admin Embedded project. Provide the model&apos;s LLM
              connection on the integration configuration, so the demo user needs no LLM key.
            </li>

            <li>
              Provision a reference to the agent workflow for the demo user through this app, with the imported
              workflow&apos;s UUID and the connection id from the previous step. The second call lists the
              demo user&apos;s workflows: the entry whose <code>kind</code> is <code>REFERENCE</code> and whose{" "}
              <code>automationUuid</code> is that UUID holds the reference&apos;s <code>workflowUuid</code>.
              <pre className="mt-2 overflow-x-auto rounded bg-muted p-2 text-xs">{PROVISION_COMMAND}</pre>
            </li>

            <li>
              Enable the reference with <code>POST /api/automation/&lt;reference workflowUuid&gt;/enable</code> on this
              app, put that UUID in <code>WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID</code> in <code>.env.local</code>, then
              restart <code>npm run dev</code>.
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
            <ChevronDownIcon
              className={twMerge(
                "size-5 shrink-0 text-muted-foreground transition-transform",
                "group-data-[panel-open]:rotate-180"
              )}
            />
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
