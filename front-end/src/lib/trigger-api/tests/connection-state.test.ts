import { describe, expect, it } from "vitest";

import { findConnectionState } from "@/lib/trigger-api/connection-state";

const INTEGRATIONS = [
  { componentName: "slack", integrationInstances: [{ credentialStatus: "VALID", enabled: true, id: 1 }], name: "Slack" },
  { componentName: "github", integrationInstances: [{ credentialStatus: "VALID", enabled: false, id: 2 }], name: "GitHub" },
  { componentName: "gmail", integrationInstances: [{ credentialStatus: "INVALID", enabled: true, id: 3 }], name: "Gmail" },
  { componentName: "jira", integrationInstances: [], name: "Jira" },
];

describe("findConnectionState", () => {
  it("reportsAnEnabledValidInstanceAsConnected", () => {
    expect(findConnectionState(INTEGRATIONS, "slack")).toBe("CONNECTED");
  });

  it("reportsADisabledInstance", () => {
    expect(findConnectionState(INTEGRATIONS, "github")).toBe("DISABLED");
  });

  it("reportsInvalidCredentials", () => {
    expect(findConnectionState(INTEGRATIONS, "gmail")).toBe("INVALID_CREDENTIALS");
  });

  it("reportsNoInstanceOrNoIntegrationAsNotConnected", () => {
    expect(findConnectionState(INTEGRATIONS, "jira")).toBe("NOT_CONNECTED");
    expect(findConnectionState(INTEGRATIONS, "asana")).toBe("NOT_CONNECTED");
    expect(findConnectionState(INTEGRATIONS, null)).toBe("NOT_CONNECTED");
  });

  it("prefersAUsableInstanceAmongSeveral", () => {
    const integrations = [
      {
        componentName: "slack",
        integrationInstances: [
          { credentialStatus: "VALID", enabled: false, id: 1 },
          { credentialStatus: "VALID", enabled: true, id: 2 },
        ],
        name: "Slack",
      },
    ];

    expect(findConnectionState(integrations, "slack")).toBe("CONNECTED");
  });
});
