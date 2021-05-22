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
};
