"use client";

import { CodeEditorCard } from "@/components/code-playground/code-editor-card";
import { errorMessage, readSourceProperty } from "@/components/code-playground/response-text";
import { integrationStarterFileName, integrationStarterSource } from "@/components/code-playground/starters";
import {
  EnableAndRunCards,
  IntegrationI,
  IntegrationListCard,
  useIntegrationSteps,
} from "@/components/playground/integration-steps";
import Link from "next/link";
import { useState } from "react";

export function IntegrationCodePlayground() {
  const [deployError, setDeployError] = useState<string | null>(null);
  const [deploySucceeded, setDeploySucceeded] = useState(false);
  const [deployedComponentName, setDeployedComponentName] = useState<string | undefined>(
    readSourceProperty(integrationStarterSource, "componentName")
  );
  const [deployedDescription, setDeployedDescription] = useState<string | undefined>(
    readSourceProperty(integrationStarterSource, "description")
  );
  const [deploying, setDeploying] = useState(false);
  const [fileName, setFileName] = useState(integrationStarterFileName);
  const [source, setSource] = useState(integrationStarterSource);

  // A code integration is keyed by its component, but a visual integration on the same component can exist too, so the
  // one whose description matches the source's is preferred.
  const pickDeployedIntegration = (integrations: IntegrationI[]) => {
    const componentIntegrations = integrations.filter(
      (integration) => deployedComponentName && integration.componentName === deployedComponentName
    );

    return (
      componentIntegrations.find((integration) => integration.description === deployedDescription) ??
      componentIntegrations[0]
    );
  };

  const steps = useIntegrationSteps({
    noWorkflowHint: "Deploy the integration and select a workflow before running it.",
    pickIntegration: pickDeployedIntegration,
  });

  const deploy = async () => {
    setDeploying(true);
    setDeployError(null);
    setDeploySucceeded(false);

    try {
      const response = await fetch("/api/code-playground/integration/deploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName, source }),
      });

      if (!response.ok) {
        setDeployError(errorMessage(await response.text(), response.status));

        return;
      }

      setDeploySucceeded(true);
      setDeployedComponentName(readSourceProperty(source, "componentName"));
      setDeployedDescription(readSourceProperty(source, "description"));

      await steps.loadIntegrations();
    } catch (deployFailure) {
      setDeployError(deployFailure instanceof Error ? deployFailure.message : "Deploy failed");
    } finally {
      setDeploying(false);
    }
  };

  const resetSource = () => {
    setSource(integrationStarterSource);
    setFileName(integrationStarterFileName);
    setDeployError(null);
    setDeploySucceeded(false);
  };

  return (
    <div className="flex w-full flex-col gap-6">
      <CodeEditorCard
        deploying={deploying}
        description={
          <>
            Edit a code integration and deploy it with{" "}
            <code>POST /api/embedded/v1/integration-code-workflows/deploy?enable=true</code>. A code integration is
            keyed by its <code>componentName</code>: deploying again for the same component publishes a new version of
            it. <code>enable=true</code> also enables it in this environment, so connected users can connect it right
            away.
            <span className="mt-2 block">
              Gmail needs OAuth app credentials, so prepare the code integration in ByteChef once before the first
              deploy: <strong>Embedded &rsaquo; Integrations &rsaquo; New Code Integration</strong> (JavaScript, Gmail
              component, a name such as <code>Gmail Code</code>), then{" "}
              <strong>Integration Configurations &rsaquo; New</strong> for it with your Google OAuth client id and
              secret, enabled. Deploying here then updates that integration and keeps its credentials.
            </span>
            <span className="mt-2 block">
              <strong>Notify Slack on New Email</strong> posts to Slack through its declared <code>slack</code>{" "}
              connection, which an administrator provides, so the deploy leaves it disabled. In{" "}
              <strong>Integration Configurations</strong>, edit that workflow on this integration&apos;s configuration,
              pick a Slack connection and enable it. Its <code>channel</code> input points at Slack&apos;s own channel
              input, so the connect dialog lists that workspace&apos;s channels to pick from. Its Gmail trigger needs
              nothing there: it runs on the connected user&apos;s integration connection.
            </span>
          </>
        }
        fileName={fileName}
        onDeploy={deploy}
        onFileNameChange={setFileName}
        onReset={resetSource}
        onSourceChange={setSource}
        source={source}
        title="1. Write and Deploy"
      >
        {deployError && (
          <pre className="overflow-auto whitespace-pre-wrap rounded-md bg-red-50 p-4 text-sm text-red-700">
            {deployError}
          </pre>
        )}

        {deploySucceeded && (
          <p className="rounded-md bg-green-50 p-4 text-sm text-green-700">
            Deployed and enabled. Connect it from the{" "}
            <Link className="font-medium underline" href="/integrations">
              Integrations
            </Link>{" "}
            page.
          </p>
        )}
      </CodeEditorCard>

      <IntegrationListCard
        description={
          <>
            The connected user&rsquo;s integrations from <code>GET /api/embedded/v1/integrations</code>. The one built
            on <code>{deployedComponentName ?? "your component"}</code> is highlighted.
          </>
        }
        noSelectionHint={
          <>
            No integration built on <code>{deployedComponentName ?? "your component"}</code> is listed yet. Deploy it
            above.
          </>
        }
        selectedLabel="Just deployed"
        steps={steps}
        title="2. Connect It"
      />

      <EnableAndRunCards
        idleHint="Deploy, connect and enable, then run the workflow."
        noWorkflowsHint="Deploy the integration above to list its workflows."
        steps={steps}
      />
    </div>
  );
}
