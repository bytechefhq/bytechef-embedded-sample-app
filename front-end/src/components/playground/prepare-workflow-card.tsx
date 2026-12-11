"use client";

import { CollapsibleCard } from "@/components/playground/collapsible-card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CheckIcon, CopyIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

interface PrepareWorkflowCardProps {
  description: ReactNode;
  sampleWorkflowJson: string;
  steps: ReactNode;
  title: string;
}

export function PrepareWorkflowCard({ description, sampleWorkflowJson, steps, title }: PrepareWorkflowCardProps) {
  const [copied, setCopied] = useState(false);

  const copySampleWorkflow = async () => {
    await navigator.clipboard.writeText(sampleWorkflowJson);

    setCopied(true);

    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <CollapsibleCard contentClassName="flex flex-col gap-4" description={description} title={title}>
      <ol className="list-decimal space-y-1 pl-5 text-sm">{steps}</ol>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="sampleWorkflow">Sample workflow</Label>

          <Button onClick={copySampleWorkflow} size="sm" type="button" variant="outline">
            {copied ? <CheckIcon className="mr-2 size-4" /> : <CopyIcon className="mr-2 size-4" />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>

        <Textarea className="font-mono text-sm" id="sampleWorkflow" readOnly rows={16} value={sampleWorkflowJson} />
      </div>
    </CollapsibleCard>
  );
}
