"use client";

import { ExecuteAction } from "@/components/component-kit/execute-action";
import { TriggersPanel } from "@/components/trigger-api/triggers-panel";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

const TABS = [
  {
    description: "Call any component action via the embedded API and inspect the raw execution result.",
    id: "actions",
    label: "Actions",
  },
  {
    description: "Subscribe the connected user to a component trigger and watch the signed events ByteChef delivers.",
    id: "triggers",
    label: "Triggers",
  },
] as const;

type TabIdType = (typeof TABS)[number]["id"];

function ComponentKitTabs() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeTab: TabIdType = searchParams.get("tab") === "triggers" ? "triggers" : "actions";
  const activeTabDefinition = TABS.find((tab) => tab.id === activeTab)!;

  const selectTab = (tabId: TabIdType) => {
    router.replace(tabId === "actions" ? pathname : `${pathname}?tab=${tabId}`, { scroll: false });
  };

  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">ComponentKit Playground</h1>

        <p className="mt-1 text-sm text-muted-foreground">{activeTabDefinition.description}</p>
      </div>

      <div aria-label="ComponentKit" className="flex gap-1 border-b" role="tablist">
        {TABS.map((tab) => (
          <button
            aria-controls={`component-kit-${tab.id}`}
            aria-selected={activeTab === tab.id}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
            id={`component-kit-tab-${tab.id}`}
            key={tab.id}
            onClick={() => selectTab(tab.id)}
            role="tab"
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div aria-labelledby={`component-kit-tab-${activeTab}`} id={`component-kit-${activeTab}`} role="tabpanel">
        {activeTab === "actions" ? <ExecuteAction /> : <TriggersPanel />}
      </div>
    </div>
  );
}

export default function ComponentKitPage() {
  return (
    <Suspense>
      <ComponentKitTabs />
    </Suspense>
  );
}
