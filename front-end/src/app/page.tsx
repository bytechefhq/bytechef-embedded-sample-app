import Link from "next/link";
import {
  ArrowRightLeftIcon,
  FoldersIcon,
  MessageCircleIcon,
  PackagePlusIcon,
  RadioTowerIcon,
  SquareIcon,
  WebhookIcon,
  WorkflowIcon,
  ZapIcon
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const pages = [
  {
    description: "Call any component action via the embedded API and inspect the raw execution result.",
    href: "/component-kit",
    icon: FoldersIcon,
    name: "ComponentKit Playground"
  },
  {
    description: "Subscribe a connected user to component triggers and watch signed events arrive live.",
    href: "/trigger-api",
    icon: RadioTowerIcon,
    name: "Trigger API Playground"
  },
  {
    description: "Dispatch application events to trigger workflows and watch how they respond.",
    href: "/app-event",
    icon: ZapIcon,
    name: "App Event Playground"
  },
  {
    description: "Execute a workflow by sending it a request, then view the returned payload.",
    href: "/request",
    icon: WebhookIcon,
    name: "Request Playground"
  },
  {
    description: "Let a connected user map your app's fields to their integration's fields in the Connect dialog, then preview the mapping both ways.",
    href: "/field-mapping",
    icon: ArrowRightLeftIcon,
    name: "Field Mapping Playground"
  },
  {
    description: "Provision a catalog workflow released to this environment as a reference for the connected user, then enable and run it.",
    href: "/automation",
    icon: PackagePlusIcon,
    name: "Automation Playground"
  },
  {
    description: "Chat with an assistant backed by the embedded MCP server and its available tools.",
    href: "/chat-mcp",
    icon: MessageCircleIcon,
    name: "MCP Chat"
  },
  {
    description: "Chat with an assistant powered by ComponentKit to explore and build workflows.",
    href: "/chat-component-kit",
    icon: MessageCircleIcon,
    name: "ComponentKit Chat"
  },
  {
    description: "Browse, create, and manage the automations available in this workspace.",
    href: "/automations",
    icon: WorkflowIcon,
    name: "Automations"
  },
  {
    description: "Connect and configure third-party integrations for connected users.",
    href: "/integrations",
    icon: SquareIcon,
    name: "Integrations"
  }
];

export default function HomePage() {
  return (
    <div className="w-full">
      <h1 className="text-xl font-semibold">Dashboard</h1>

      <p className="mt-1 text-muted-foreground">
        An overview of everything you can explore in this embedded sample app.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {pages.map((page) => (
          <Link key={page.href} href={page.href} className="block">
            <Card className="h-full transition-colors hover:border-primary">
              <CardHeader>
                <CardTitle className="flex items-center gap-x-2">
                  <page.icon className="h-5 w-5 shrink-0" aria-hidden="true" />

                  {page.name}
                </CardTitle>

                <CardDescription>{page.description}</CardDescription>
              </CardHeader>

              <CardContent />
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
