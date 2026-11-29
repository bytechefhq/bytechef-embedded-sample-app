"use client";

import { LiveEvents } from "./live-events";
import { SetupChecklist } from "./setup-checklist";
import { SubscribeForm } from "./subscribe-form";
import { SubscriptionList } from "./subscription-list";
import { findConnectionState, type IntegrationI } from "@/lib/trigger-api/connection-state";
import { readHttpError } from "@/lib/trigger-api/http-error";
import { useCallback, useEffect, useMemo, useState } from "react";

export function TriggersPanel() {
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
