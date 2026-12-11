import { describe, expect, it } from "vitest";

import { stripFixedParameters, withFixedParameters } from "@/lib/workflow-builder-agent/tool-shaping";

describe("tool shaping", () => {
  it("removesGroupAndFinalStepTypeFromPropertiesAndRequired", () => {
    const schema = stripFixedParameters({
      properties: { finalStepType: { type: "string" }, group: { type: "string" }, prompt: { type: "string" } },
      required: ["group", "prompt", "finalStepType"],
      type: "object",
    });

    expect(schema).toEqual({ properties: { prompt: { type: "string" } }, required: ["prompt"], type: "object" });
  });

  it("doesNotMutateTheInputSchema", () => {
    const input = {
      properties: { group: { type: "string" as const }, prompt: { type: "string" as const } },
      required: ["group", "prompt"],
      type: "object" as const,
    };

    stripFixedParameters(input);

    expect(input.required).toEqual(["group", "prompt"]);
    expect(Object.keys(input.properties)).toEqual(["group", "prompt"]);
  });

  it("dropsRequiredWhenEveryRequiredPropertyIsFixed", () => {
    const schema = stripFixedParameters({
      properties: { finalStepType: { type: "string" }, group: { type: "string" }, scope: { type: "string" } },
      required: ["group", "finalStepType"],
      type: "object",
    });

    expect(schema).toEqual({ properties: { scope: { type: "string" } }, type: "object" });
    expect("required" in schema).toBe(false);
  });

  it("handlesASchemaWithoutPropertiesOrRequired", () => {
    expect(stripFixedParameters({ type: "object" })).toEqual({ type: "object" });
  });

  it("overwritesModelSentFixedParameters", () => {
    expect(withFixedParameters({ finalStepType: "x/v1/y", group: "other", prompt: "p" })).toEqual({
      finalStepType: "sampleApp/v1/sendResult",
      group: "workflow-builder-playground",
      prompt: "p",
    });
  });

  it("addsFixedParametersWhenTheModelSentNone", () => {
    expect(withFixedParameters({})).toEqual({
      finalStepType: "sampleApp/v1/sendResult",
      group: "workflow-builder-playground",
    });
  });
});
