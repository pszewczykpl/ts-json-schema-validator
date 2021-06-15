import { BuiltInFormat, JsonSchema } from "./types";

export const s = {
  string(opts: {
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    format?: BuiltInFormat | string;
  } = {}): JsonSchema {
    return { type: "string", ...opts };
  },

  number(opts: { minimum?: number; maximum?: number } = {}): JsonSchema {
    return { type: "number", ...opts };
  },

  integer(opts: { minimum?: number; maximum?: number } = {}): JsonSchema {
    return { type: "integer", ...opts };
  },

  boolean(): JsonSchema {
    return { type: "boolean" };
  },

  array(
    items: JsonSchema,
    opts: { minItems?: number; maxItems?: number; uniqueItems?: boolean } = {}
  ): JsonSchema {
    return { type: "array", items, ...opts };
  },

  object(
    properties: Record<string, JsonSchema>,
    opts: { required?: string[]; additionalProperties?: boolean | JsonSchema } = {}
  ): JsonSchema {
    return { type: "object", properties, ...opts };
  },

  enum(values: unknown[]): JsonSchema {
    return { enum: values };
  },

  const(value: unknown): JsonSchema {
    return { const: value };
  },

  oneOf(schemas: JsonSchema[]): JsonSchema {
    return { oneOf: schemas };
  }
};
