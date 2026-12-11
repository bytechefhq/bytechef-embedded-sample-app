"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";

interface CollapsibleCardPropsI {
  children: ReactNode;
  contentClassName?: string;
  description: ReactNode;
  title: ReactNode;
}

export function CollapsibleCard({ children, contentClassName, description, title }: CollapsibleCardPropsI) {
  return (
    <Collapsible defaultOpen render={<Card />}>
      <CardHeader>
        <CardTitle>
          <CollapsibleTrigger className="group flex w-full items-center justify-between gap-4 text-left">
            {title}
            <ChevronDownIcon className="size-5 shrink-0 text-muted-foreground transition-transform group-data-[panel-open]:rotate-180" />
          </CollapsibleTrigger>
        </CardTitle>

        <CardDescription>{description}</CardDescription>
      </CardHeader>

      <CollapsibleContent>
        <CardContent className={contentClassName}>{children}</CardContent>
      </CollapsibleContent>
    </Collapsible>
  );
}
