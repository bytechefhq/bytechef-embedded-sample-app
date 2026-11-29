"use client";

import { LiveEvents } from "@/components/trigger-api/live-events";
import { SetupChecklist } from "@/components/trigger-api/setup-checklist";
import { SubscribeForm } from "@/components/trigger-api/subscribe-form";
import { SubscriptionList } from "@/components/trigger-api/subscription-list";
import { findConnectionState, type IntegrationI } from "@/lib/trigger-api/connection-state";
import { readHttpError } from "@/lib/trigger-api/http-error";
import { useCallback, useEffect, useMemo, useState } from "react";

export default function TriggerApiPage() {
  const [integrations, setIntegrations] = useState<IntegrationI[]>([]);
  const [integrationsError, setIntegrationsError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedComponentName, setSelectedComponentName] = useState<string | null>(null);

  const componentNames = useMemo(
    () =>
      [
        ...new Set(
          integrations
            .map((integration) => integration.componentName)
            .filter((componentName): componentName is string => Boolean(componentName))
        ),
      ].sort(),
    [integrations]
  );

  const connectionState = useMemo(
    () => findConnectionState(integrations, selectedComponentName),
    [integrations, selectedComponentName]
  );

  const refreshSubscriptions = useCallback(() => setRefreshKey((currentKey) => currentKey + 1), []);

  useEffect(() => {
    const loadIntegrations = async () => {
      try {
        const response = await fetch("/api/integrations");

        if (!response.ok) {
          setIntegrationsError(await readHttpError(response));

          return;
        }

        setIntegrationsError(null);
        setIntegrations(await response.json());
      } catch (error) {
        setIntegrationsError(error instanceof Error ? error.message : String(error));
      }
    };

    loadIntegrations();
  }, []);

  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Trigger API Playground</h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Subscribe the connected user to a component trigger and watch the signed events ByteChef delivers.
        </p>
      </div>

      <SetupChecklist
        connectionState={connectionState}
        selectedComponentName={selectedComponentName}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <SubscribeForm
            componentNames={componentNames}
            integrationsError={integrationsError}
            onComponentChange={setSelectedComponentName}
            onSubscribed={refreshSubscriptions}
            selectedComponentName={selectedComponentName}
          />

          <SubscriptionList refreshKey={refreshKey} />
        </div>

        <LiveEvents onSubscriptionEvent={refreshSubscriptions} />
      </div>
    </div>
  );
}
