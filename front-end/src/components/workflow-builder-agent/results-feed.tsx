"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { readHttpError } from "@/lib/trigger-api/http-error";
import type { WorkflowResultI } from "@/lib/workflow-builder-agent/result-store";
import { useEffect, useState } from "react";

const POLL_INTERVAL_MILLIS = 5000;

export function ResultsFeed() {
  const [results, setResults] = useState<WorkflowResultI[]>([]);
  const [resultsError, setResultsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let pollTimeout: ReturnType<typeof setTimeout> | undefined;

    const loadResults = async () => {
      try {
        const response = await fetch("/api/workflow-builder-agent/results", { cache: "no-store" });

        if (cancelled) {
          return;
        }

        if (!response.ok) {
          setResultsError(await readHttpError(response));

          return;
        }

        setResultsError(null);
        setResults(await response.json());
      } catch (error) {
        if (!cancelled) {
          setResultsError(error instanceof Error ? error.message : String(error));
        }
      }
    };

    const pollResults = async () => {
      await loadResults();

      if (!cancelled) {
        pollTimeout = setTimeout(pollResults, POLL_INTERVAL_MILLIS);
      }
    };

    pollResults();

    return () => {
      cancelled = true;

      clearTimeout(pollTimeout);
    };
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Results</CardTitle>

        <CardDescription>
          What the built workflows sent back to /api/workflow-builder-agent/results, newest first.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {resultsError && <p className="text-sm text-red-600">{resultsError}</p>}

        {!resultsError && !results.length && (
          <p className="text-sm text-muted-foreground">
            Waiting for results. Run a workflow from the list above, or wait for its schedule.
          </p>
        )}

        {results.map((workflowResult, index) => (
          <div className="flex flex-col gap-1 rounded-md border p-3" key={`${workflowResult.receivedAt}-${index}`}>
            <span className="text-xs text-muted-foreground">
              {new Date(workflowResult.receivedAt).toLocaleString()}
            </span>

            <p className="whitespace-pre-wrap text-sm">{workflowResult.result}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
