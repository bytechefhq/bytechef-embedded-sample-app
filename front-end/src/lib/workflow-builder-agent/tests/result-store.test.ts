import { beforeEach, describe, expect, it, vi } from "vitest";

import { MAX_RESULTS } from "@/lib/workflow-builder-agent/constants";
import { listResults, recordResult, resetResultStoreForTests } from "@/lib/workflow-builder-agent/result-store";

describe("result store", () => {
  beforeEach(() => {
    resetResultStoreForTests();
  });

  it("addsReceivedAtToARecordedResult", () => {
    const result = recordResult({ group: "builderGroup", result: "done" });

    expect(result.group).toBe("builderGroup");
    expect(result.result).toBe("done");
    expect(Number.isNaN(Date.parse(result.receivedAt))).toBe(false);
  });

  it("keepsOnlyTheNewestResultsPerGroup", () => {
    for (let index = 0; index < 55; index++) {
      recordResult({ group: "builderGroup", result: String(index) });
    }

    expect(listResults("builderGroup")).toHaveLength(MAX_RESULTS);
    expect(listResults("builderGroup")[0].result).toBe("54");
    expect(listResults("other")).toEqual([]);
  });

  it("survivesAFreshModuleInstance", async () => {
    recordResult({ group: "builderGroup", result: "kept" });

    vi.resetModules();

    const freshModule = await import("@/lib/workflow-builder-agent/result-store");

    expect(freshModule.listResults("builderGroup")[0].result).toBe("kept");
  });
});
