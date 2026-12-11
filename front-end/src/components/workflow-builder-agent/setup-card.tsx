"use client";

import { CollapsibleCard } from "@/components/playground/collapsible-card";
import { PrepareWorkflowCard } from "@/components/playground/prepare-workflow-card";
import type { AgentModeType } from "@/components/workflow-builder-agent/mode-toggle";
import agentWorkflow from "@/lib/workflow-builder-agent/agent-workflow.json";

const AGENT_WORKFLOW_JSON = JSON.stringify(agentWorkflow, null, 2);

const CREATE_CONNECTION_COMMAND = `TOKEN=$(curl -s -X POST http://localhost:3001/api/token \\
  -H 'Content-Type: application/json' \\
  -d '{"externalUserId":"1234567890","name":"John Doe"}' | jq -r .token)

curl -X POST http://localhost:8080/api/embedded/v1/components/sampleApp/connections \\
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -H 'X-Environment: DEVELOPMENT' \\
  -d '{"name":"Sample app","connectionVersion":1,"authorizationType":"CUSTOM",
    "parameters":{"baseUrl":"<this app, as ByteChef reaches it>","signingSecret":"whsec_<your secret>"}}'`;

const PROVISION_COMMAND = `curl -X POST http://localhost:3000/api/automation/<agent workflow uuid>/provision \\
  -H 'Content-Type: application/json' -d '{"connections":{"sampleApp":<connection id>}}'`;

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
        <code>POST /api/embedded/v1/components/sampleApp/connections</code> with it. The answer is the connection
        id. Adjust the hosts, the environment and the external user id to your <code>.env.local</code>.
        <pre className="mt-2 overflow-x-auto rounded bg-muted p-2 text-xs">{CREATE_CONNECTION_COMMAND}</pre>
      </li>

      <li>
        <code>baseUrl</code> must be this app as ByteChef reaches it. When ByteChef runs in Docker, use{" "}
        <code>http://host.docker.internal:3000</code>; for ByteChef Cloud, a tunnel such as{" "}
        <code>cloudflared tunnel --url http://localhost:3000</code>. From any host other than this machine,{" "}
        <code>src/proxy.ts</code> lets through only the signed <code>POST</code>s to{" "}
        <code>/api/workflow-builder-agent/results</code>, <code>/api/workflow-builder-agent/replies</code> and{" "}
        <code>/api/trigger-events</code>, and answers <code>404</code> to everything else.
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
          "This app starts it with your message and shows the reply it posts back. " +
          "Each message starts a new, stateless run, so this app cannot check that you confirmed turning a workflow " +
          "on or deleting it: in this mode that rule is only in the agent's prompt."
        }
        sampleWorkflowJson={AGENT_WORKFLOW_JSON}
        steps={
          <>
            <SharedSteps />

            <li>
              Copy the agent workflow below, import it into an admin Embedded automation project and note its
              workflow UUID. Publish the project.
            </li>

            <li>
              Release it to the environment in <code>NEXT_PUBLIC_BYTECHEF_ENVIRONMENT</code>: on the project&apos;s{" "}
              <strong>Configurations</strong> tab create a configuration for that environment, enabled, pinned to the
              published version and with the agent workflow switched on. On that configuration, provide your
              Anthropic connection for the agent workflow&apos;s model, so the demo user needs no LLM key. See{" "}
              <strong>Release templates to the environment</strong> in <code>front-end/README.md</code>.
            </li>

            <li>
              Provision a reference to the agent workflow for the demo user through this app, with the imported
              workflow&apos;s UUID and the connection id from the previous steps.
              <pre className="mt-2 overflow-x-auto rounded bg-muted p-2 text-xs">{PROVISION_COMMAND}</pre>
            </li>

            <li>
              Enable the reference with <code>POST /api/automation/&lt;agent workflow uuid&gt;/enable</code> on this
              app, put the imported workflow&apos;s UUID in <code>WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID</code> in{" "}
              <code>.env.local</code>, then restart <code>npm run dev</code>. To check, optionally,{" "}
              <code>GET /api/automation/workflows</code> lists the reference with <code>kind</code>{" "}
              <code>REFERENCE</code> and that UUID as its <code>automationUuid</code>.
            </li>
          </>
        }
        title="Set up: Agent in ByteChef"
      />
    );
  }

  return (
    <CollapsibleCard
      description={
        "The agent runs in this app and calls the workflow tools through the Embedded Tool API. " +
        "Building a workflow takes a while: each one is generated while the request waits. " +
        "This app enforces confirmation: the agent may turn a workflow on or delete it only with a confirmation " +
        "token a tool returned before your latest message, so it has to ask you first."
      }
      title="Set up: Agent in this app"
    >
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <SharedSteps />

        <li>
          Set <code>ANTHROPIC_API_KEY</code> in <code>.env.local</code> for the agent&apos;s model.
        </li>
      </ol>
    </CollapsibleCard>
  );
}
