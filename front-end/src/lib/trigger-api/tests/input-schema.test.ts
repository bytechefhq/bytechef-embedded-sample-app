import { describe, expect, it } from "vitest";

import { buildInput, type FormFieldI, parseInputJson, toFormFields } from "@/lib/trigger-api/input-schema";

const SCHEMA = JSON.stringify({
  properties: {
    channel: { description: "The channel to watch.", title: "Channel", type: "string" },
    includeBots: { type: "boolean" },
    labels: { items: { type: "string" }, title: "Labels", type: "array" },
    limit: { title: "Limit", type: "integer" },
    options: { title: "Options", type: "object" },
    priority: { enum: ["LOW", "HIGH"], title: "Priority", type: "string" },
    threshold: { title: "Threshold", type: "number" },
  },
  required: ["channel"],
  type: "object",
});

function fieldsOf(schema: string): FormFieldI[] {
  const fields = toFormFields(schema);

  if (!fields) {
    throw new Error("Expected form fields");
  }

  return fields;
}

describe("toFormFields", () => {
  it("mapsPrimitiveKinds", () => {
    const fields = fieldsOf(SCHEMA);

    expect(fields.find((field) => field.name === "channel")).toEqual({
      description: "The channel to watch.",
      kind: "string",
      name: "channel",
      required: true,
      title: "Channel",
    });
    expect(fields.find((field) => field.name === "includeBots")).toMatchObject({
      kind: "boolean",
      required: false,
      title: "Include bots",
    });
    expect(fields.find((field) => field.name === "limit")?.kind).toBe("integer");
    expect(fields.find((field) => field.name === "threshold")?.kind).toBe("number");
  });

  it("mapsEnumAndStringArray", () => {
    const fields = fieldsOf(SCHEMA);

    expect(fields.find((field) => field.name === "priority")).toMatchObject({
      kind: "enum",
      options: ["LOW", "HIGH"],
    });
    expect(fields.find((field) => field.name === "labels")?.kind).toBe("stringArray");
  });

  it("fallsBackToJsonForObjects", () => {
    expect(fieldsOf(SCHEMA).find((field) => field.name === "options")?.kind).toBe("json");
  });

  it.each([null, "not json"])("returnsNullForMissingOrInvalidSchema %s", (inputSchema) => {
    expect(toFormFields(inputSchema)).toBeNull();
  });

  it("treatsANullPropertyAsJson", () => {
    expect(toFormFields(JSON.stringify({ properties: { extra: null } }))).toEqual([
      { kind: "json", name: "extra", required: false, title: "Extra" },
    ]);
  });

  it("humanizesPropertyNamesWithoutTitle", () => {
    const fields = fieldsOf(
      JSON.stringify({ properties: { channel_id: { type: "string" }, pageURL: { type: "string" } } })
    );

    expect(fields.map((field) => field.title)).toEqual(["Channel id", "Page URL"]);
  });

  it("returnsEmptyFieldsWithoutProperties", () => {
    expect(toFormFields(JSON.stringify({ type: "object" }))).toEqual([]);
  });
});

describe("buildInput", () => {
  const fields = fieldsOf(SCHEMA);

  it("buildsTypedInput", () => {
    expect(
      buildInput(fields, {
        channel: "C0123",
        includeBots: true,
        labels: "bug\n\n  urgent  \n",
        limit: "10",
        options: '{"deep": true}',
        priority: "",
        threshold: "0.5",
      })
    ).toEqual({
      input: {
        channel: "C0123",
        includeBots: true,
        labels: ["bug", "urgent"],
        limit: 10,
        options: { deep: true },
        threshold: 0.5,
      },
    });
  });

  it("buildsAnEmptyInputWithoutFields", () => {
    expect(buildInput([], {})).toEqual({ input: {} });
  });

  it("reportsAMissingRequiredField", () => {
    expect(buildInput(fields, { channel: "  " })).toEqual({ error: "Channel is required" });
  });

  it("reportsInvalidJson", () => {
    expect(buildInput(fields, { channel: "C0123", options: "{oops" })).toEqual({
      error: "Options must be valid JSON",
    });
  });

  it("reportsAnInvalidNumber", () => {
    expect(buildInput(fields, { channel: "C0123", limit: "ten" })).toEqual({ error: "Limit must be a number" });
  });
});

describe("parseInputJson", () => {
  it("acceptsAnObject", () => {
    expect(parseInputJson('{"channel": "C0123"}')).toEqual({ input: { channel: "C0123" } });
  });

  it.each(["[]", "null", "5", '"text"'])("rejectsANonObject %s", (text) => {
    expect(parseInputJson(text)).toEqual({ error: "Input must be a JSON object" });
  });

  it("rejectsInvalidJson", () => {
    expect(parseInputJson("{oops")).toEqual({ error: "Input must be valid JSON" });
  });
});
