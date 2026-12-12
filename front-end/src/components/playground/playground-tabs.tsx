"use client";

import { resolvePlaygroundTabId } from "@/lib/playground-tabs";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ReactNode, Suspense } from "react";

export interface PlaygroundTabI {
  description: ReactNode;
  id: string;
  label: string;
  panel: ReactNode;
}

interface PlaygroundTabsProps {
  ariaLabel: string;
  idPrefix: string;
  tabs: PlaygroundTabI[];
  title: string;
}

export function PlaygroundTabs(props: PlaygroundTabsProps) {
  return (
    <Suspense>
      <PlaygroundTabsContent {...props} />
    </Suspense>
  );
}

function PlaygroundTabsContent({ ariaLabel, idPrefix, tabs, title }: PlaygroundTabsProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeTabId = resolvePlaygroundTabId(
    searchParams.get("tab"),
    tabs.map((tab) => tab.id)
  );
  const activeTab = tabs.find((tab) => tab.id === activeTabId)!;

  const selectTab = (tabId: string) => {
    router.replace(tabId === tabs[0].id ? pathname : `${pathname}?tab=${tabId}`, { scroll: false });
  };

  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">{title}</h1>

        <p className="mt-1 text-sm text-muted-foreground">{activeTab.description}</p>
      </div>

      <div aria-label={ariaLabel} className="flex gap-1 border-b" role="tablist">
        {tabs.map((tab) => (
          <button
            aria-controls={`${idPrefix}-${tab.id}`}
            aria-selected={activeTabId === tab.id}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              activeTabId === tab.id
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
            id={`${idPrefix}-tab-${tab.id}`}
            key={tab.id}
            onClick={() => selectTab(tab.id)}
            role="tab"
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div aria-labelledby={`${idPrefix}-tab-${activeTabId}`} id={`${idPrefix}-${activeTabId}`} role="tabpanel">
        {activeTab.panel}
      </div>
    </div>
  );
}
