"use client";

import { SchemaFields } from "@/components/trigger-api/schema-fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { readHttpError } from "@/lib/trigger-api/http-error";
import { buildInput, type FormValuesType, parseInputJson, toFormFields } from "@/lib/trigger-api/input-schema";
import type { TriggerI } from "@/lib/trigger-api/types";
import { Loader2Icon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

const SELECT_CLASS_NAME = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm";

interface SubscribeFormPropsI {
  componentNames: string[];
  integrationsError: string | null;
  onComponentChange: (componentName: string | null) => void;
  onSubscribed: () => void;
  selectedComponentName: string | null;
}

export function SubscribeForm({
  componentNames,
  integrationsError,
  onComponentChange,
  onSubscribed,
  selectedComponentName,
}: SubscribeFormPropsI) {
  const [componentVersion, setComponentVersion] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [externalId, setExternalId] = useState("");
  const [formValues, setFormValues] = useState<FormValuesType>({});
  const [inputJson, setInputJson] = useState("{}");
  const [jsonMode, setJsonMode] = useState(false);
  const [loadingTriggers, setLoadingTriggers] = useState(false);
  const [name, setName] = useState("");
  const [selectedTriggerName, setSelectedTriggerName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [triggers, setTriggers] = useState<TriggerI[]>([]);

  const selectedTrigger = useMemo(
    () => triggers.find((trigger) => trigger.name === selectedTriggerName) || null,
    [selectedTriggerName, triggers]
  );

  const formFields = useMemo(() => toFormFields(selectedTrigger?.inputSchema ?? null), [selectedTrigger]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!selectedComponentName || !selectedTrigger) {
      return;
    }

    setError(null);
    setSuccess(null);

    let input: Record<string, unknown>;

    if (jsonMode || !formFields) {
      const parsed = parseInputJson(inputJson);

      if ("error" in parsed) {
        setError(parsed.error);

        return;
      }

      input = parsed.input;
    } else {
      const built = buildInput(formFields, formValues);

      if ("error" in built) {
        setError(built.error);

        return;
      }

      input = built.input;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/trigger-api/subscriptions", {
        body: JSON.stringify({
          componentName: selectedComponentName,
          componentVersion,
          externalId: externalId || undefined,
          input,
          name: name || undefined,
          triggerName: selectedTrigger.name,
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        setError(await readHttpError(response));

        return;
      }

      const subscription = await response.json();

      setSuccess(`Subscription ${subscription.id} created with status ${subscription.status}.`);

      onSubscribed();
    } catch (submitError) {
      setError(`Could not reach the sample app: ${submitError instanceof Error ? submitError.message : String(submitError)}`);
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    setTriggers([]);
    setSelectedTriggerName("");
    setError(null);
    setLoadingTriggers(false);

    if (!selectedComponentName) {
      return;
    }

    // Aborting on cleanup drops a load that finishes after the user picked another component, including one whose
    // body is still being read, so its triggers or its error never land on the new selection.
    const abortController = new AbortController();
    const { signal } = abortController;

    const loadTriggers = async () => {
      setLoadingTriggers(true);

      try {
        const response = await fetch(
          `/api/trigger-api/triggers?componentName=${encodeURIComponent(selectedComponentName)}&componentVersion=${componentVersion}`,
          { signal }
        );

        if (!response.ok) {
          const message = await readHttpError(response);

          if (!signal.aborted) {
            setError(message);
          }

          return;
        }

        const loadedTriggers: TriggerI[] = await response.json();

        if (!signal.aborted) {
          setTriggers(loadedTriggers);
          setSelectedTriggerName(loadedTriggers[0]?.name ?? "");
        }
      } catch (loadError) {
        if (!signal.aborted) {
          setError(`Could not load triggers: ${loadError instanceof Error ? loadError.message : String(loadError)}`);
        }
      } finally {
        if (!signal.aborted) {
          setLoadingTriggers(false);
        }
      }
    };

    loadTriggers();

    return () => {
      abortController.abort();
    };
  }, [componentVersion, selectedComponentName]);

  useEffect(() => {
    setFormValues({});
    setInputJson("{}");
    setJsonMode(false);
    setSuccess(null);
  }, [selectedTriggerName]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Subscribe</CardTitle>

        <CardDescription>Subscribe the connected user to one of a component&apos;s triggers.</CardDescription>
      </CardHeader>

      <CardContent>
        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <fieldset className="flex gap-4 border-0 p-0">
            <div className="flex flex-1 flex-col gap-2">
              <Label htmlFor="componentName">Component</Label>

              <select
                className={SELECT_CLASS_NAME}
                id="componentName"
                onChange={(event) => onComponentChange(event.target.value || null)}
                value={selectedComponentName ?? ""}
              >
                <option value="">
                  {integrationsError
                    ? "Could not load integrations"
                    : componentNames.length
                      ? "Select a component..."
                      : "No integrations found"}
                </option>

                {componentNames.map((componentName) => (
                  <option key={componentName} value={componentName}>
                    {componentName}
                  </option>
                ))}
              </select>

              {integrationsError && (
                <p className="rounded-md bg-red-50 p-2 text-xs text-red-700">
                  Could not load integrations: {integrationsError}
                </p>
              )}
            </div>

            <div className="flex w-24 flex-col gap-2">
              <Label htmlFor="componentVersion">Version</Label>

              <Input
                id="componentVersion"
                min={1}
                onChange={(event) => setComponentVersion(Math.max(1, Number(event.target.value) || 1))}
                type="number"
                value={componentVersion}
              />
            </div>
          </fieldset>

          <div className="flex flex-col gap-2">
            <Label htmlFor="triggerName">Trigger</Label>

            <select
              className={SELECT_CLASS_NAME}
              disabled={!triggers.length}
              id="triggerName"
              onChange={(event) => setSelectedTriggerName(event.target.value)}
              value={selectedTriggerName}
            >
              {loadingTriggers && <option value="">Loading triggers...</option>}

              {!loadingTriggers && !triggers.length && <option value="">No triggers</option>}

              {triggers.map((trigger) => (
                <option key={trigger.name} value={trigger.name}>
                  {trigger.title || trigger.name}
                </option>
              ))}
            </select>

            {selectedTrigger && (
              <div className="flex items-start gap-2 text-sm text-muted-foreground">
                <Badge className="shrink-0" variant="secondary">
                  {selectedTrigger.type}
                </Badge>

                <span>{selectedTrigger.description}</span>
              </div>
            )}
          </div>

          {selectedTrigger && (
            <>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Input</span>

                {formFields && (
                  <div className="flex gap-1">
                    <Button
                      onClick={() => setJsonMode(false)}
                      size="sm"
                      type="button"
                      variant={jsonMode ? "ghost" : "secondary"}
                    >
                      Form
                    </Button>

                    <Button
                      onClick={() => setJsonMode(true)}
                      size="sm"
                      type="button"
                      variant={jsonMode ? "secondary" : "ghost"}
                    >
                      JSON
                    </Button>
                  </div>
                )}
              </div>

              {formFields && !jsonMode ? (
                <SchemaFields fields={formFields} onChange={setFormValues} values={formValues} />
              ) : (
                <Textarea
                  className="font-mono text-sm"
                  onChange={(event) => setInputJson(event.target.value)}
                  rows={6}
                  value={inputJson}
                />
              )}

              <fieldset className="flex gap-4 border-0 p-0">
                <div className="flex flex-1 flex-col gap-2">
                  <Label htmlFor="subscriptionName">Name</Label>

                  <Input
                    id="subscriptionName"
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Optional label"
                    value={name}
                  />
                </div>

                <div className="flex flex-1 flex-col gap-2">
                  <Label htmlFor="externalId">External id</Label>

                  <Input
                    id="externalId"
                    onChange={(event) => setExternalId(event.target.value)}
                    placeholder="Echoed in every event"
                    value={externalId}
                  />
                </div>
              </fieldset>
            </>
          )}

          {error && (
            <pre className="overflow-auto whitespace-pre-wrap rounded-md bg-red-50 p-3 text-sm text-red-700">
              {error}
            </pre>
          )}

          {success && <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">{success}</p>}

          <Button disabled={!selectedTrigger || submitting} type="submit">
            {submitting && <Loader2Icon className="mr-2 size-4 animate-spin" />}
            Subscribe
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
