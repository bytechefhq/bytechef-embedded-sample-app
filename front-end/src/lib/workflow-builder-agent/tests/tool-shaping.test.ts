import { describe, expect, it } from "vitest";

import {
  declaredPropertyNames,
  stripFixedParameters,
  withFixedParameters,
} from "@/lib/workflow-builder-agent/tool-shaping";

const CREATE_PROPERTY_NAMES = ["finalStepType", "group", "prompt"];

const LIST_PROPERTY_NAMES = ["group", "scope"];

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
      properties: { finalStepType: { type: "string" }, group: { type: "string" }, workflowUuid: { type: "string" } },
      required: ["group", "finalStepType"],
      type: "object",
    });

    expect(schema).toEqual({ properties: { workflowUuid: { type: "string" } }, type: "object" });
    expect("required" in schema).toBe(false);
  });

  it("removesScopeFromTheListSchema", () => {
    const schema = stripFixedParameters({
      properties: { group: { type: "string" }, scope: { enum: ["GROUP", "ALL"], type: "string" } },
      required: ["group"],
      type: "object",
    });

    expect(schema).toEqual({ properties: {}, type: "object" });
  });

  it("handlesASchemaWithoutPropertiesOrRequired", () => {
    expect(stripFixedParameters({ type: "object" })).toEqual({ type: "object" });
  });

  it("overwritesModelSentFixedParameters", () => {
    expect(
      withFixedParameters({ finalStepType: "x/v1/y", group: "other", prompt: "p" }, CREATE_PROPERTY_NAMES)
    ).toEqual({
      finalStepType: "sampleApp/v1/sendResult",
      group: "workflow-builder-playground",
      prompt: "p",
    });
  });

  it("addsFixedParametersWhenTheModelSentNone", () => {
    expect(withFixedParameters({}, CREATE_PROPERTY_NAMES)).toEqual({
      finalStepType: "sampleApp/v1/sendResult",
      group: "workflow-builder-playground",
    });
  });

  it("pinsTheScopeOfTheListToolToGroup", () => {
    expect(withFixedParameters({ scope: "ALL" }, LIST_PROPERTY_NAMES)).toEqual({
      group: "workflow-builder-playground",
      scope: "GROUP",
    });
  });

  it("dropsFixedParametersTheToolDoesNotDeclare", () => {
    expect(withFixedParameters({ finalStepType: "x/v1/y", scope: "ALL" }, ["group", "workflowUuid"])).toEqual({
      group: "workflow-builder-playground",
    });
  });

  it("listsTheDeclaredPropertyNames", () => {
    expect(declaredPropertyNames({ properties: { group: {}, scope: {} }, type: "object" })).toEqual(["group", "scope"]);
    expect(declaredPropertyNames({ type: "object" })).toEqual([]);
  });
});
