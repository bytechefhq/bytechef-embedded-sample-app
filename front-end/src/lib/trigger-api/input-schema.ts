// Turns a trigger's inputSchema (a JSON Schema carried as a string) into simple form fields, and the filled-in form back
// into the subscription's input. Anything beyond flat primitives, enums and string arrays is edited as JSON.

export type FormFieldKindType = "string" | "number" | "integer" | "boolean" | "enum" | "stringArray" | "json";

export interface FormFieldI {
  description?: string;
  kind: FormFieldKindType;
  name: string;
  options?: string[];
  required: boolean;
  title: string;
}

export type FormValuesType = Record<string, string | boolean>;

interface JsonSchemaPropertyI {
  description?: string;
  enum?: unknown[];
  items?: { type?: string };
  title?: string;
  type?: string | string[];
}

// ByteChef's generated inputSchema carries no "title", so derive a readable label from the property name:
// "channel_id" -> "Channel id", "includeBots" -> "Include bots", "pageURL" -> "Page URL".
function humanize(name: string): string {
  const words = name
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .trim()
    .split(/\s+/)
    .map((word, index) => {
      if (word.length > 1 && word === word.toUpperCase()) {
        return word;
      }

      return index === 0 ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : word.toLowerCase();
    });

  return words.join(" ") || name;
}

function toKind(property: JsonSchemaPropertyI | null): FormFieldKindType {
  if (!property || typeof property !== "object") {
    return "json";
  }

  const type = Array.isArray(property.type) ? property.type.find((candidate) => candidate !== "null") : property.type;

  if (Array.isArray(property.enum) && property.enum.every((value) => typeof value === "string")) {
    return "enum";
  }

  if (type === "string" || type === "number" || type === "integer" || type === "boolean") {
    return type;
  }

  if (type === "array" && property.items?.type === "string") {
    return "stringArray";
  }

  return "json";
}

/** Returns null when the schema is missing or not JSON, so the caller can fall back to editing raw JSON. */
export function toFormFields(inputSchema: string | null): FormFieldI[] | null {
  if (!inputSchema) {
    return null;
  }

  let schema: { properties?: Record<string, JsonSchemaPropertyI | null>; required?: string[] };

  try {
    schema = JSON.parse(inputSchema);
  } catch {
    return null;
  }

  if (!schema || typeof schema !== "object") {
    return null;
  }

  const requiredNames = new Set(Array.isArray(schema.required) ? schema.required : []);

  const properties: Record<string, JsonSchemaPropertyI | null> =
    schema.properties && typeof schema.properties === "object" ? schema.properties : {};

  return Object.entries(properties).map(([name, property]) => {
    const kind = toKind(property);

    return {
      ...(property?.description ? { description: property.description } : {}),
      kind,
      name,
      ...(kind === "enum" ? { options: property?.enum as string[] } : {}),
      required: requiredNames.has(name),
      title: property?.title || humanize(name),
    };
  });
}

export function buildInput(
  fields: FormFieldI[],
  values: FormValuesType
): { input: Record<string, unknown> } | { error: string } {
  const input: Record<string, unknown> = {};

  for (const field of fields) {
    const value = values[field.name];

    if (field.kind === "boolean") {
      if (typeof value === "boolean") {
        input[field.name] = value;
      }

      continue;
    }

    const text = typeof value === "string" ? value.trim() : "";

    if (!text) {
      if (field.required) {
        return { error: `${field.title} is required` };
      }

      continue;
    }

    if (field.kind === "number" || field.kind === "integer") {
      const number = Number(text);

      if (Number.isNaN(number) || (field.kind === "integer" && !Number.isInteger(number))) {
        return { error: `${field.title} must be a number` };
      }

      input[field.name] = number;
    } else if (field.kind === "stringArray") {
      input[field.name] = text
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
    } else if (field.kind === "json") {
      try {
        input[field.name] = JSON.parse(text);
      } catch {
        return { error: `${field.title} must be valid JSON` };
      }
    } else {
      input[field.name] = text;
    }
  }

  return { input };
}

/** Parses the raw JSON input. A subscription's input must be a JSON object; anything else ByteChef rejects. */
export function parseInputJson(text: string): { input: Record<string, unknown> } | { error: string } {
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: "Input must be valid JSON" };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { error: "Input must be a JSON object" };
  }

  return { input: parsed as Record<string, unknown> };
}
