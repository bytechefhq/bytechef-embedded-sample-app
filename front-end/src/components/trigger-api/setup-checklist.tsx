"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2Icon, CircleDashedIcon, CopyIcon } from "lucide-react";
import type { ConnectionStateType } from "@/lib/trigger-api/connection-state";
import { useEffect, useState } from "react";

const POLL_INTERVAL_MILLIS = 5000;

interface SetupStatusI {
  signingSecretConfigured: boolean;
  webhookReachable: boolean;
}

interface SetupChecklistPropsI {
  connectionState: ConnectionStateType;
  selectedComponentName: string | null;
}

function connectionMessage(connectionState: ConnectionStateType, componentName: string | null): string {
  if (!componentName) {
    return "Pick a component below.";
  }

  switch (connectionState) {
    case "CONNECTED":
      return `The connected user has an enabled ${componentName} integration instance.`;
    case "DISABLED":
      return `The connected user's ${componentName} integration instance is disabled. Enable it on the Integrations page, or subscribing fails.`;
    case "INVALID_CREDENTIALS":
      return `The connected user's ${componentName} credentials are invalid. Reconnect the integration on the Integrations page.`;
    default:
      return `Connect the ${componentName} integration for the connected user on the Integrations page first.`;
  }
}

function ChecklistItem({ children, done, title }: { children: React.ReactNode; done: boolean; title: string }) {
  return (
    <li className="flex gap-3">
      {done ? (
        <CheckCircle2Icon aria-label="Done" className="mt-0.5 size-5 shrink-0 text-green-600" />
      ) : (
        <CircleDashedIcon aria-label="Not done" className="mt-0.5 size-5 shrink-0 text-amber-500" />
      )}

      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">{title}</span>

        <div className="text-sm text-muted-foreground">{children}</div>
      </div>
    </li>
  );
}

export function SetupChecklist({ connectionState, selectedComponentName }: SetupChecklistPropsI) {
  const [receiverUrl, setReceiverUrl] = useState("/api/trigger-events");
  const [copied, setCopied] = useState(false);
  const [setupStatus, setSetupStatus] = useState<SetupStatusI | null>(null);

  const setupComplete = Boolean(setupStatus?.signingSecretConfigured && setupStatus?.webhookReachable);

  const copyReceiverUrl = async () => {
    await navigator.clipboard.writeText(receiverUrl);

    setCopied(true);

    setTimeout(() => setCopied(false), 1500);
  };

  useEffect(() => {
    setReceiverUrl(`${window.location.origin}/api/trigger-events`);
  }, []);

  useEffect(() => {
    if (setupComplete) {
      return;
    }

    let cancelled = false;

    const loadSetupStatus = async () => {
      try {
        const response = await fetch("/api/trigger-events/setup", { cache: "no-store" });

        if (!cancelled && response.ok) {
          setSetupStatus(await response.json());
        }
      } catch {
        // Keep the last known status; the next poll retries.
      }
    };

    loadSetupStatus();

    const pollInterval = setInterval(loadSetupStatus, POLL_INTERVAL_MILLIS);

    return () => {
      cancelled = true;

      clearInterval(pollInterval);
    };
  }, [setupComplete]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Setup</CardTitle>

        <CardDescription>
          ByteChef delivers trigger events to one webhook URL per environment. Point it at this app and the events show
          up below as they arrive.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <ul className="flex flex-col gap-4">
          <ChecklistItem done={Boolean(setupStatus?.signingSecretConfigured)} title="Signing secret configured">
            Copy the <code>whsec_...</code> secret from <strong>Settings &gt; Trigger Events</strong> in ByteChef into{" "}
            <code>BYTECHEF_TRIGGER_EVENTS_SIGNING_SECRET</code> in <code>.env.local</code>, then restart{" "}
            <code>npm run dev</code>.
          </ChecklistItem>

          <ChecklistItem done={Boolean(setupStatus?.webhookReachable)} title="Webhook reachable">
            <p>
              Save this receiver as the webhook URL in <strong>Settings &gt; Trigger Events</strong>, then press{" "}
              <strong>Send test event</strong>. ByteChef only delivers to a public host: expose this app with a tunnel,
              or, for a local ByteChef, allow-list the exact host in <code>bytechef.webhook-delivery.allowed-hosts</code>{" "}
              (see the README).
            </p>

            <div className="mt-2 flex items-center gap-2">
              <code className="rounded bg-muted px-2 py-1 text-xs text-foreground">{receiverUrl}</code>

              <Button onClick={copyReceiverUrl} size="sm" type="button" variant="outline">
                <CopyIcon className="mr-1 size-3.5" />

                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </ChecklistItem>

          <ChecklistItem
            done={Boolean(selectedComponentName) && connectionState === "CONNECTED"}
            title="Connected user has the integration"
          >
            {connectionMessage(connectionState, selectedComponentName)}
          </ChecklistItem>
        </ul>
      </CardContent>
    </Card>
  );
}
