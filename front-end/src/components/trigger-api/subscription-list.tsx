"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { readHttpError } from "@/lib/trigger-api/http-error";
import type { TriggerSubscriptionI, TriggerSubscriptionStatusType } from "@/lib/trigger-api/types";
import { RefreshCwIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

const STATUS_VARIANTS: Record<TriggerSubscriptionStatusType, "default" | "secondary" | "destructive" | "outline"> = {
  CONNECTION_ERROR: "destructive",
  DISABLED: "secondary",
  ENABLED: "default",
  FAILED: "destructive",
};

interface SubscriptionListPropsI {
  refreshKey: number;
}

export function SubscriptionList({ refreshKey }: SubscriptionListPropsI) {
  const [actionError, setActionError] = useState<string | null>(null);
  const [busySubscriptionId, setBusySubscriptionId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [subscriptions, setSubscriptions] = useState<TriggerSubscriptionI[]>([]);

  const loadSubscriptions = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch("/api/trigger-api/subscriptions", { cache: "no-store" });

      if (!response.ok) {
        setError(`Could not load subscriptions: ${await readHttpError(response)}`);

        return;
      }

      setError(null);
      setSubscriptions(await response.json());
    } finally {
      setLoading(false);
    }
  }, []);

  const runAction = async (subscription: TriggerSubscriptionI, action: "delete" | "disable" | "enable") => {
    if (action === "delete" && !confirm(`Delete subscription ${subscription.id}?`)) {
      return;
    }

    setActionError(null);
    setBusySubscriptionId(subscription.id);

    try {
      const response =
        action === "delete"
          ? await fetch(`/api/trigger-api/subscriptions/${subscription.id}`, { method: "DELETE" })
          : await fetch(`/api/trigger-api/subscriptions/${subscription.id}/${action}`, { method: "POST" });

      if (!response.ok) {
        // Kept apart from the list error, which a successful reload below clears.
        setActionError(`Could not ${action} subscription ${subscription.id}: ${await readHttpError(response)}`);
      }

      await loadSubscriptions();
    } finally {
      setBusySubscriptionId(null);
    }
  };

  useEffect(() => {
    loadSubscriptions();
  }, [loadSubscriptions, refreshKey]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="flex flex-col gap-1.5">
          <CardTitle>Subscriptions</CardTitle>

          <CardDescription>The connected user&apos;s trigger subscriptions in this environment.</CardDescription>
        </div>

        <Button disabled={loading} onClick={loadSubscriptions} size="sm" type="button" variant="outline">
          <RefreshCwIcon className={`mr-1 size-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {actionError && (
          <pre className="overflow-auto whitespace-pre-wrap rounded-md bg-red-50 p-3 text-sm text-red-700">
            {actionError}
          </pre>
        )}

        {error && <pre className="overflow-auto whitespace-pre-wrap rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</pre>}

        {!subscriptions.length && !error && (
          <p className="text-sm text-muted-foreground">{loading ? "Loading..." : "No subscriptions yet."}</p>
        )}

        {subscriptions.map((subscription) => (
          <div className="flex flex-col gap-2 rounded-md border p-3" key={subscription.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-col">
                <span className="text-sm font-medium">{subscription.name || `Subscription ${subscription.id}`}</span>

                <span className="text-xs text-muted-foreground">
                  #{subscription.id} · {subscription.componentName} v{subscription.componentVersion} ·{" "}
                  {subscription.triggerName}
                  {subscription.externalId && ` · ${subscription.externalId}`}
                </span>
              </div>

              <Badge variant={STATUS_VARIANTS[subscription.status]}>{subscription.status}</Badge>
            </div>

            {subscription.error && (
              <p className="text-xs text-red-700">
                {subscription.error.code}
                {subscription.error.message && `: ${subscription.error.message}`}
              </p>
            )}

            {subscription.lastDeliveryError && (
              <p className="text-xs text-red-700">Last delivery failed: {subscription.lastDeliveryError}</p>
            )}

            {subscription.staticWebhookUrl && (
              <p className="break-all text-xs text-muted-foreground">
                Static webhook URL: <code>{subscription.staticWebhookUrl}</code>
              </p>
            )}

            <div className="flex gap-2">
              {subscription.status === "ENABLED" ? (
                <Button
                  disabled={busySubscriptionId === subscription.id}
                  onClick={() => runAction(subscription, "disable")}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  Disable
                </Button>
              ) : (
                <Button
                  disabled={busySubscriptionId === subscription.id}
                  onClick={() => runAction(subscription, "enable")}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  Enable
                </Button>
              )}

              <Button
                disabled={busySubscriptionId === subscription.id}
                onClick={() => runAction(subscription, "delete")}
                size="sm"
                type="button"
                variant="ghost"
              >
                Delete
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
