import { AutomationCodePlayground } from "@/app/automation/automation-code-playground";
import { AutomationTemplatesPlayground } from "@/app/automation/automation-templates-playground";
import { SetupInstructionsCard } from "@/components/code-playground/setup-instructions-card";
import { PlaygroundTabs } from "@/components/playground/playground-tabs";
import { isPlatformApiKeyConfigured } from "@/lib/server-config";

// Read BYTECHEF_PLATFORM_API_KEY on every request rather than once at build time.
export const dynamic = "force-dynamic";

export default function AutomationPlaygroundPage() {
  return (
    <PlaygroundTabs
      ariaLabel="Automation Playground"
      idPrefix="automation-playground"
      tabs={[
        {
          description:
            "Provision a workflow built in ByteChef's editor for the connected user, then enable and run it.",
          id: "built",
          label: "Built in ByteChef",
          panel: <AutomationTemplatesPlayground />,
        },
        {
          description:
            "Write a workflow as code, deploy it to the catalog, then provision, enable and run it for the connected user.",
          id: "code",
          label: "Code",
          panel: isPlatformApiKeyConfigured() ? <AutomationCodePlayground /> : <SetupInstructionsCard />,
        },
      ]}
      title="Automation Playground"
    />
  );
}
