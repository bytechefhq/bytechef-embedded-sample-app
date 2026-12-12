import { IntegrationBuiltPlayground } from "@/app/integration/integration-built-playground";
import { IntegrationCodePlayground } from "@/app/integration/integration-code-playground";
import { SetupInstructionsCard } from "@/components/code-playground/setup-instructions-card";
import { PlaygroundTabs } from "@/components/playground/playground-tabs";
import { isPlatformApiKeyConfigured } from "@/lib/server-config";

// Read BYTECHEF_PLATFORM_API_KEY on every request rather than once at build time.
export const dynamic = "force-dynamic";

export default function IntegrationPlaygroundPage() {
  return (
    <PlaygroundTabs
      ariaLabel="Integration Playground"
      idPrefix="integration-playground"
      tabs={[
        {
          description:
            "Connect an integration built in ByteChef's editor for the connected user, then enable and run its workflows.",
          id: "built",
          label: "Built in ByteChef",
          panel: <IntegrationBuiltPlayground />,
        },
        {
          description:
            "Write an integration as code and deploy it, then connect it, enable and run its workflows for the connected user.",
          id: "code",
          label: "Code",
          panel: isPlatformApiKeyConfigured() ? <IntegrationCodePlayground /> : <SetupInstructionsCard />,
        },
      ]}
      title="Integration Playground"
    />
  );
}
