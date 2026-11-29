"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { FormFieldI, FormValuesType } from "@/lib/trigger-api/input-schema";

interface SchemaFieldsPropsI {
  fields: FormFieldI[];
  onChange: (values: FormValuesType) => void;
  values: FormValuesType;
}

export function SchemaFields({ fields, onChange, values }: SchemaFieldsPropsI) {
  if (fields.length === 0) {
    return <p className="text-sm text-muted-foreground">This trigger takes no input.</p>;
  }

  const setValue = (name: string, value: string | boolean) => onChange({ ...values, [name]: value });

  return (
    <fieldset className="flex flex-col gap-4 border-0 p-0">
      {fields.map((field) => {
        const fieldId = `trigger-input-${field.name}`;
        const textValue = typeof values[field.name] === "string" ? (values[field.name] as string) : "";

        return (
          <div className="flex flex-col gap-2" key={field.name}>
            <Label htmlFor={fieldId}>
              {field.title}

              {field.required && <span className="ml-0.5 text-red-600">*</span>}
            </Label>

            {field.kind === "boolean" && (
              <Switch
                checked={values[field.name] === true}
                id={fieldId}
                onCheckedChange={(checked) => setValue(field.name, checked)}
              />
            )}

            {field.kind === "enum" && (
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm"
                id={fieldId}
                onChange={(event) => setValue(field.name, event.target.value)}
                value={textValue}
              >
                <option value="">Select...</option>

                {field.options?.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            )}

            {(field.kind === "string" || field.kind === "number" || field.kind === "integer") && (
              <Input
                id={fieldId}
                onChange={(event) => setValue(field.name, event.target.value)}
                step={field.kind === "integer" ? 1 : "any"}
                type={field.kind === "string" ? "text" : "number"}
                value={textValue}
              />
            )}

            {(field.kind === "stringArray" || field.kind === "json") && (
              <Textarea
                className="font-mono text-sm"
                id={fieldId}
                onChange={(event) => setValue(field.name, event.target.value)}
                placeholder={field.kind === "stringArray" ? "One value per line" : "JSON value"}
                rows={3}
                value={textValue}
              />
            )}

            {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}

            {field.kind === "stringArray" && (
              <p className="text-xs text-muted-foreground">
                One value per line. If the trigger expects objects in this list, switch to JSON.
              </p>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
