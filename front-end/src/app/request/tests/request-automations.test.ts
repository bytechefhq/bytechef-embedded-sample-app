import { describe, expect, it } from "vitest";

import { toRequestAutomations } from "@/app/request/request-automations";

describe("toRequestAutomations", () => {
  it("lists a copy the connected user owns under its own workflow UUID", () => {
    const automations = toRequestAutomations([
      {
        automationUuid: null,
        components: [{ name: "request" }, { name: "dataTable" }],
        enabled: true,
        kind: "COPY",
        label: "Deal summary",
        workflowUuid: "copy-uuid",
      },
    ]);

    expect(automations).toEqual([{ enabled: true, kind: "COPY", label: "Deal summary", workflowUuid: "copy-uuid" }]);
  });

  it("lists a provisioned reference under the UUID of its automation", () => {
    const automations = toRequestAutomations([
      {
        automationUuid: "automation-uuid",
        components: [{ name: "request" }],
        enabled: false,
        kind: "REFERENCE",
        label: "Ask Ava",
        workflowUuid: "reference-row-uuid",
      },
    ]);

    expect(automations).toEqual([
      { enabled: false, kind: "REFERENCE", label: "Ask Ava", workflowUuid: "automation-uuid" },
    ]);
  });

  it("leaves out automations without a Request trigger and dangling references", () => {
    const automations = toRequestAutomations([
      { components: [{ name: "schedule" }], enabled: true, kind: "COPY", label: "Nightly", workflowUuid: "nightly" },
      {
        automationUuid: "gone",
        components: [{ name: "request" }],
        dangling: true,
        enabled: true,
        kind: "REFERENCE",
        label: "Gone",
        workflowUuid: "gone-row",
      },
    ]);

    expect(automations).toEqual([]);
  });
});
