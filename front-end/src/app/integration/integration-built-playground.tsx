"use client";

import { PrepareWorkflowCard } from "@/components/playground/prepare-workflow-card";
import {
  EnableAndRunCards,
  IntegrationI,
  IntegrationListCard,
  useIntegrationSteps,
} from "@/components/playground/integration-steps";
import { useState } from "react";

const sampleWorkflow = {
  label: "Fetch Recent Emails",
  description: "Created from the Integration Playground. Returns the connected user's most recent emails.",
  inputs: [],
  triggers: [
    {
      label: "Await Workflow and Respond",
      name: "trigger_1",
      type: "request/v1/awaitWorkflowAndRespond",
      parameters: {},
    },
  ],
  tasks: [
    {
      label: "Search Email",
      name: "googleMail_1",
      type: "googleMail/v1/searchEmail",
      parameters: {
        maxResults: "${trigger_1.body.maxResults}",
      },
    },
  ],
  outputs: [
    {
      name: "emails",
      value: "${googleMail_1.messages}",
    },
  ],
};

const sampleWorkflowJson = JSON.stringify(sampleWorkflow, null, 2);

export function IntegrationBuiltPlayground() {
  const [selectedIntegrationId, setSelectedIntegrationId] = useState<number | undefined>(undefined);

  const pickSelectedIntegration = (integrations: IntegrationI[]) =>
    integrations.find((integration) => integration.id === selectedIntegrationId);

  const steps = useIntegrationSteps({
    noWorkflowHint: "Pick an integration and select a workflow before running it.",
    pickIntegration: pickSelectedIntegration,
  });

  return (
    <div className="flex w-full flex-col gap-6">
      <PrepareWorkflowCard
        description={
          <>
            An integration is built on one component, here Gmail, and the connected user connects their own account to
            it. Its workflows run on that connection, so the Gmail step below needs no connection of its own.
          </>
        }
        sampleWorkflowJson={sampleWorkflowJson}
        steps={
          <>
            <li>
              In ByteChef, open <strong>Embedded &rsaquo; Integrations</strong> and create an integration on the Gmail
              component.
            </li>

            <li>
              Gmail needs OAuth app credentials: open <strong>Integration Configurations &rsaquo; New</strong> for it
              and enter your Google OAuth client id and secret.
            </li>

            <li>
              Create a workflow in the integration, open its code editor, replace the definition with the workflow below
              and save.
            </li>

            <li>Publish the integration, and enable its configuration for this app&rsquo;s environment.</li>

            <li>Pick it in step 2.</li>
          </>
        }
        title="1. Prepare the Integration in ByteChef"
      />

      <IntegrationListCard
        description={
          <>
            The connected user&rsquo;s integrations from <code>GET /api/embedded/v1/integrations</code>. Click one to
            select it, then connect it on the Integrations page.
          </>
        }
        noSelectionHint="Click an integration to select it."
        onSelect={(integration) => setSelectedIntegrationId(integration.id)}
        selectedLabel="Selected"
        steps={steps}
        title="2. Pick and Connect It"
      />

      <EnableAndRunCards
        idleHint="Pick, connect and enable, then run the workflow."
        noWorkflowsHint="Pick an integration above to list its workflows."
        steps={steps}
      />
    </div>
  );
}
