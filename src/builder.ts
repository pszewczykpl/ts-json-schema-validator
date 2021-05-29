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
};
