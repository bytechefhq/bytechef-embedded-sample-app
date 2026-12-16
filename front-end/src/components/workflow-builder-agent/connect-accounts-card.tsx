"use client";

import { ConnectDialogOpener } from "@/components/connect-dialog-opener";
import { Button } from "@/components/ui/button";
import { fetchComponentConnections, fetchIntegrations, fetchWorkflows, getToken } from "@/lib/api";
import { fetchWorkflowAccounts, type WorkflowAccountsI } from "@/lib/workflow-builder-agent/missing-accounts";
import { CheckIcon, PlugIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface OpenDialogI {
  integrationId: string;
  jwtToken: string;
}

interface ConnectAccountsCardPropsI {
  workflowUuid: string;
}

export function ConnectAccountsCard({ workflowUuid }: ConnectAccountsCardPropsI) {
  const [error, setError] = useState<string | null>(null);
  const [openDialog, setOpenDialog] = useState<OpenDialogI | null>(null);
  const [shown, setShown] = useState(false);
  const [workflowAccounts, setWorkflowAccounts] = useState<WorkflowAccountsI | null>(null);

  const loadAccounts = useCallback(async () => {
    try {
      const loadedAccounts = await fetchWorkflowAccounts(workflowUuid, {
        fetchComponentConnections,
        fetchIntegrations,
        fetchWorkflows,
      });

      setError(null);
      setWorkflowAccounts(loadedAccounts);

      if (loadedAccounts.accounts.some((account) => !account.connected)) {
        setShown(true);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : String(loadError));
    }
  }, [workflowUuid]);

  const connectAccount = async (integrationId: number) => {
    setError(null);

    try {
      setOpenDialog({ integrationId: String(integrationId), jwtToken: await getToken() });
    } catch (tokenError) {
      setError(tokenError instanceof Error ? tokenError.message : String(tokenError));
    }
  };

  const closeDialog = () => {
    setOpenDialog(null);

    void loadAccounts();
  };

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  if (!shown && !error) {
    return null;
  }

  const accounts = workflowAccounts?.accounts ?? [];

  const allConnected = accounts.length > 0 && accounts.every((account) => account.connected);

  return (
    <section aria-label="Connect accounts" className="my-3 flex flex-col gap-3 rounded-lg border p-3 text-sm">
      {shown && (
        <p className="font-medium">
          {allConnected ? "All accounts are connected" : "Connect the accounts this workflow uses"}
        </p>
      )}

      {shown && accounts.length > 0 && (
        <ul className="flex flex-col gap-2">
          {accounts.map((account) => (
            <li className="flex min-h-9 items-center justify-between gap-3" key={account.componentName}>
              <span>{account.title}</span>

              {account.connected && (
                <span className="flex items-center gap-1 text-muted-foreground">
                  <CheckIcon aria-hidden className="size-4 text-emerald-600" />
                  Connected
                </span>
              )}

              {!account.connected && account.integrationId !== null && (
                <Button
                  aria-label={`Connect ${account.title}`}
                  disabled={openDialog !== null}
                  onClick={() => connectAccount(account.integrationId!)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  <PlugIcon aria-hidden className="mr-2 size-4" />
                  Connect
                </Button>
              )}

              {!account.connected && account.integrationId === null && (
                <span className="text-right text-muted-foreground">No integration to connect it here</span>
              )}
            </li>
          ))}
        </ul>
      )}

      {allConnected && (
        <p className="text-muted-foreground">
          {workflowAccounts?.workflowEnabled
            ? "Pause the workflow and turn it on again so it uses the new account."
            : "You can now turn the workflow on."}
        </p>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 text-red-600" role="alert">
          <span>Could not check the accounts: {error}</span>

          <Button onClick={() => void loadAccounts()} size="sm" type="button" variant="outline">
            Try again
          </Button>
        </div>
      )}

      {openDialog && (
        <ConnectDialogOpener
          integrationId={openDialog.integrationId}
          jwtToken={openDialog.jwtToken}
          onDone={closeDialog}
        />
      )}
    </section>
  );
}
