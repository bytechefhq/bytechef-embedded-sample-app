import type { JSONSchema7 } from "ai";

import { WORKFLOW_BUILDER_FINAL_STEP_TYPE, WORKFLOW_BUILDER_GROUP } from "@/lib/workflow-builder-agent/constants";

const FIXED_PARAMETER_NAMES = ["finalStepType", "group"];

export function stripFixedParameters(schema: JSONSchema7): JSONSchema7 {
  const strippedSchema: JSONSchema7 = { ...schema };

  if (schema.properties) {
    strippedSchema.properties = Object.fromEntries(
      Object.entries(schema.properties).filter(([propertyName]) => !FIXED_PARAMETER_NAMES.includes(propertyName)),
    );
  }

  if (schema.required) {
    const requiredPropertyNames = schema.required.filter(
      (propertyName) => !FIXED_PARAMETER_NAMES.includes(propertyName)
    );

    if (requiredPropertyNames.length) {
      strippedSchema.required = requiredPropertyNames;
    } else {
      delete strippedSchema.required;
    }
  }

  return strippedSchema;
}

export function withFixedParameters(parameters: Record<string, unknown>): Record<string, unknown> {
  return {
    ...parameters,
    finalStepType: WORKFLOW_BUILDER_FINAL_STEP_TYPE,
    group: WORKFLOW_BUILDER_GROUP,
  };
}
