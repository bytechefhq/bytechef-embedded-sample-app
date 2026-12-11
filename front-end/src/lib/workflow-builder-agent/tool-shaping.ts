import type { JSONSchema7 } from "ai";

import {
  WORKFLOW_BUILDER_FINAL_STEP_TYPE,
  WORKFLOW_BUILDER_GROUP,
  WORKFLOW_BUILDER_SCOPE,
} from "@/lib/workflow-builder-agent/constants";

const FIXED_PARAMETER_VALUES: Record<string, string> = {
  finalStepType: WORKFLOW_BUILDER_FINAL_STEP_TYPE,
  group: WORKFLOW_BUILDER_GROUP,
  scope: WORKFLOW_BUILDER_SCOPE,
};

const FIXED_PARAMETER_NAMES = Object.keys(FIXED_PARAMETER_VALUES);

export function declaredPropertyNames(schema: JSONSchema7): string[] {
  return Object.keys(schema.properties ?? {});
}

export function stripFixedParameters(schema: JSONSchema7): JSONSchema7 {
  const strippedSchema: JSONSchema7 = { ...schema };

  if (schema.properties) {
    strippedSchema.properties = Object.fromEntries(
      Object.entries(schema.properties).filter(([propertyName]) => !FIXED_PARAMETER_NAMES.includes(propertyName))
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

export function withFixedParameters(
  parameters: Record<string, unknown>,
  toolPropertyNames: string[]
): Record<string, unknown> {
  const fixedParameters = Object.fromEntries(
    Object.entries(parameters).filter(([parameterName]) => !FIXED_PARAMETER_NAMES.includes(parameterName))
  );

  for (const fixedParameterName of FIXED_PARAMETER_NAMES) {
    if (toolPropertyNames.includes(fixedParameterName)) {
      fixedParameters[fixedParameterName] = FIXED_PARAMETER_VALUES[fixedParameterName];
    }
  }

  return fixedParameters;
}
