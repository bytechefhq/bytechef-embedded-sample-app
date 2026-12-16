'use client'

import type { Metadata } from "next";
import { Inter, Geist } from "next/font/google";
import "./globals.css";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRightLeftIcon,
  BotIcon,
  CalendarIcon,
  ChartPieIcon,
  FilesIcon,
  FoldersIcon,
  HomeIcon,
  LayoutGridIcon,
  LinkIcon,
  MessageCircleIcon,
  MessagesSquareIcon,
  PackagePlusIcon,
  PlugZapIcon,
  SparklesIcon,
  SquareIcon,
  StoreIcon,
  UsersIcon,
  WebhookIcon,
  WorkflowIcon,
  ZapIcon
} from "lucide-react";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const inter = Inter({ subsets: ["latin"] });

// Grouped by what each page demonstrates. A group without a name has no heading.
const navigationGroups = [
  {
    name: null,
    items: [
      { name: 'Dashboard', href: '/', icon: HomeIcon },
      // { name: 'Team', href: '/team', icon: UsersIcon },
      // { name: 'Projects', href: '/projects', icon: FoldersIcon },
      // { name: 'Calendar', href: '/calendar', icon: CalendarIcon },
      // { name: 'Documents', href: '/documents', icon: FilesIcon },
      // { name: 'Reports', href: '/reports', icon: ChartPieIcon },
    ],
  },
  {
    name: 'Integrations',
    items: [
      { name: 'Integrations', href: '/integrations', icon: SquareIcon },
      { name: 'Integration Marketplace', href: '/integration-marketplace', icon: StoreIcon },
      { name: 'Field Mapping Playground', href: '/field-mapping', icon: ArrowRightLeftIcon },
      { name: 'Integration Playground', href: '/integration', icon: PlugZapIcon },
    ],
  },
  {
    name: 'Automations',
    items: [
      { name: 'Automations', href: '/automations', icon: WorkflowIcon },
      { name: 'Automation Hub', href: '/automation-hub', icon: LayoutGridIcon },
      { name: 'Automation Playground', href: '/automation', icon: PackagePlusIcon },
    ],
  },
  {
    name: 'From Your App',
    items: [
      { name: 'ComponentKit Playground', href: '/component-kit', icon: FoldersIcon },
      { name: 'App Event Playground', href: '/app-event', icon: ZapIcon },
      { name: 'Request Playground', href: '/request', icon: WebhookIcon },
      { name: 'Webhook Playground', href: '/webhook', icon: LinkIcon },
    ],
  },
  {
    name: 'Build workflows in chat',
    items: [
      { name: 'Build with ByteChef Copilot', href: '/automations/chat', icon: SparklesIcon },
      { name: 'Build with Your Own Agent', href: '/workflow-builder-agent', icon: BotIcon },
    ],
  },
  {
    name: 'Use tools in chat',
    items: [
      { name: 'MCP Chat', href: '/chat-mcp', icon: MessagesSquareIcon },
      { name: 'ComponentKit Chat', href: '/chat-component-kit', icon: MessageCircleIcon },
    ],
  },
]

function classNames(...classes: string[]) {
  return classes.filter(Boolean).join(' ')
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();

  return (
    <html lang="en" suppressHydrationWarning className={cn("font-sans", geist.variable)}>
      <body className={inter.className} suppressHydrationWarning>
        <div>
          {/* Static sidebar for desktop */}
          <div className="hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-72 lg:flex-col">
            {/* Sidebar component, swap this element with another sidebar if you like */}
            <div className="flex grow flex-col gap-y-5 overflow-y-auto bg-primary px-6">
              <div className="flex h-16 shrink-0 items-center">
                <img
                    className="h-8 w-auto"
                    src="/logo.svg"
                    alt="ACME Inc."
                />

                <span className="pl-2 text-white">ACME Inc.</span>
              </div>

              <nav className="flex flex-1 flex-col">
                <ul role="list" className="flex flex-1 flex-col gap-y-7">
                  <li className="flex flex-col gap-y-5">
                    {navigationGroups.map((group) => (
                      <div key={group.name ?? 'main'}>
                        {group.name && (
                          <div className="mb-1 text-xs font-semibold uppercase leading-6 tracking-wide text-gray-500">
                            {group.name}
                          </div>
                        )}

                        <ul role="list" className="-mx-2 space-y-1">
                          {group.items.map((item) => {
                            const isActive = pathname === item.href;
                            return (
                              <li key={item.name}>
                                <Link
                                  href={item.href}
                                  className={classNames(
                                    isActive
                                      ? 'bg-gray-800 text-white'
                                      : 'text-gray-400 hover:text-white hover:bg-gray-800',
                                    'group flex gap-x-3 rounded-md p-2 text-sm leading-6 font-semibold'
                                  )}
                                >
                                  <item.icon className="h-6 w-6 shrink-0" aria-hidden="true" />

                                  {item.name}
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </li>

                  <li className="-mx-6 mt-auto">
                    <a
                      href="#"
                      className="flex items-center gap-x-4 px-6 py-3 text-sm font-semibold leading-6 text-white hover:bg-gray-800"
                    >
                      <img
                        className="h-8 w-8 rounded-full bg-gray-800"
                        src="https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=facearea&facepad=2&w=256&h=256&q=80"
                        alt=""
                      />

                      <span className="sr-only">Your profile</span>

                      <span aria-hidden="true">Tom Cook</span>
                    </a>
                  </li>
                </ul>
              </nav>
            </div>
          </div>

          <main className="lg:pl-72">
            <div className="min-h-screen flex p-4">
              {children}
            </div>
          </main>
        </div>
      </body>
    </html>
  );
}
