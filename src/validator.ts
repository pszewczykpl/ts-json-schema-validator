import { BUILTIN_FORMATS } from "./formats";
import { FormatValidator, JsonSchema, SchemaType, ValidationError, ValidationResult } from "./types";

function escapePointer(segment: string): string {
  return segment.replace(/~/g, "~0").replace(/\//g, "~1");
}
