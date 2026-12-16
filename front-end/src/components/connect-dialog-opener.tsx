"use client";

import { useEffect } from "react";
import { useConnectDialog } from "@bytechef/embedded";

import { BYTECHEF_APP_BASE_URL, BYTECHEF_ENVIRONMENT } from "@/lib/config";

type ConnectDialogOpenerProps = {
  integrationId: string;
  jwtToken: string;
  onDone: () => void;
  toolsOnly?: boolean;
};

// Opens the SDK connect dialog. The hook has no close callback, so watch its portal and report back once it empties.
export function ConnectDialogOpener({ integrationId, jwtToken, onDone, toolsOnly = false }: ConnectDialogOpenerProps) {
  const { closeDialog, openDialog } = useConnectDialog({
    baseUrl: BYTECHEF_APP_BASE_URL,
    environment: BYTECHEF_ENVIRONMENT,
    integrationId,
    jwtToken,
    toolsOnly,
  });

  useEffect(() => {
    openDialog();

    const observer = new MutationObserver(() => {
      const portal = document.getElementById("connect-dialog-portal");

      if (portal && portal.childNodes.length === 0) {
        onDone();
      }
    });

    const portal = document.getElementById("connect-dialog-portal");

    if (portal) {
      observer.observe(portal, { childList: true });
    }

    return () => {
      observer.disconnect();
      closeDialog();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
