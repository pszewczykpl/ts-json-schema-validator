import { BUILTIN_FORMATS } from "./formats";
import { FormatValidator, JsonSchema, SchemaType, ValidationError, ValidationResult } from "./types";

function escapePointer(segment: string): string {
  return segment.replace(/~/g, "~0").replace(/\//g, "~1");
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
  }
  if (typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    const ka = Object.keys(a as Record<string, unknown>);
    const kb = Object.keys(b as Record<string, unknown>);
    if (ka.length !== kb.length) return false;
    return ka.every((k) =>
      Object.prototype.hasOwnProperty.call(b, k) &&
      deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])
    );
  }
  return false;
}

function matchesType(value: unknown, expected: SchemaType): boolean {
  switch (expected) {
    case "null":
      return value === null;
    case "array":
      return Array.isArray(value);
    case "object":
      return typeof value === "object" && value !== null && !Array.isArray(value);
    case "integer":
      return typeof value === "number" && Number.isFinite(value) && Number.isInteger(value);
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "string":
      return typeof value === "string";
    case "boolean":
      return typeof value === "boolean";
  }
}

export class SchemaValidator {
  private readonly formats: Map<string, FormatValidator>;

  constructor(customFormats: Record<string, FormatValidator> = {}) {
    this.formats = new Map([
      ...Object.entries(BUILTIN_FORMATS),
      ...Object.entries(customFormats)
    ]);
  }

  public addFormat(name: string, validator: FormatValidator): void {
    this.formats.set(name, validator);
  }

  public validate(schema: JsonSchema, data: unknown): ValidationResult {
    const errors: ValidationError[] = [];
    this.validateNode(schema, data, "", errors);
    return { valid: errors.length === 0, errors };
  }

  private validateNode(
    schema: JsonSchema,
    value: unknown,
    path: string,
    errors: ValidationError[]
  ): void {
    const pointer = path === "" ? "/" : path;

    if (schema.const !== undefined && !deepEqual(value, schema.const)) {
      errors.push({
        path: pointer,
        keyword: "const",
        message: "value does not match const constraint"
      });
    }

    if (schema.enum !== undefined && !schema.enum.some((item) => deepEqual(value, item))) {
      errors.push({
        path: pointer,
        keyword: "enum",
        message: "value is not in allowed enum list"
      });
    }

    if (schema.oneOf !== undefined) {
      let matchCount = 0;
      for (const candidate of schema.oneOf) {
        const subErrors: ValidationError[] = [];
        this.validateNode(candidate, value, path, subErrors);
        if (subErrors.length === 0) {
          matchCount++;
        }
      }
      if (matchCount !== 1) {
        errors.push({
          path: pointer,
          keyword: "oneOf",
          message: `value matched ${matchCount} schemas in oneOf (expected exactly 1)`
        });
      }
    }

    if (schema.type !== undefined) {
      const allowed = Array.isArray(schema.type) ? schema.type : [schema.type];
      if (!allowed.some((t) => matchesType(value, t))) {
        errors.push({
          path: pointer,
          keyword: "type",
          message: `expected type ${allowed.join(" | ")}`
        });
        return;
      }
    }

    if (typeof value === "string") {
      if (schema.minLength !== undefined && value.length < schema.minLength) {
        errors.push({
          path: pointer,
          keyword: "minLength",
          message: `length must be >= ${schema.minLength}`
        });
      }
      if (schema.maxLength !== undefined && value.length > schema.maxLength) {
        errors.push({
          path: pointer,
          keyword: "maxLength",
          message: `length must be <= ${schema.maxLength}`
        });
      }
      if (schema.pattern !== undefined) {
        const regex = new RegExp(schema.pattern);
        if (!regex.test(value)) {
          errors.push({
            path: pointer,
            keyword: "pattern",
            message: `value does not match pattern "${schema.pattern}"`
          });
        }
      }
      if (schema.format !== undefined) {
        const checker = this.formats.get(schema.format);
        if (checker && !checker(value)) {
          errors.push({
            path: pointer,
            keyword: "format",
            message: `value does not match format "${schema.format}"`
          });
        }
      }
    }

    if (typeof value === "number") {
      if (schema.minimum !== undefined && value < schema.minimum) {
        errors.push({
          path: pointer,
          keyword: "minimum",
          message: `value must be >= ${schema.minimum}`
        });
      }
      if (schema.maximum !== undefined && value > schema.maximum) {
        errors.push({
          path: pointer,
          keyword: "maximum",
          message: `value must be <= ${schema.maximum}`
        });
      }
    }

    if (Array.isArray(value)) {
      if (schema.minItems !== undefined && value.length < schema.minItems) {
        errors.push({
          path: pointer,
          keyword: "minItems",
          message: `array must contain at least ${schema.minItems} items`
        });
      }
      if (schema.maxItems !== undefined && value.length > schema.maxItems) {
        errors.push({
          path: pointer,
          keyword: "maxItems",
          message: `array must contain at most ${schema.maxItems} items`
        });
      }
      if (schema.uniqueItems) {
        for (let i = 0; i < value.length; i++) {
          for (let j = i + 1; j < value.length; j++) {
            if (deepEqual(value[i], value[j])) {
              errors.push({
                path: `${path}/${j}`,
                keyword: "uniqueItems",
                message: `duplicate array item at index ${j}`
              });
              break;
            }
          }
        }
      }
      if (schema.items) {
        for (let i = 0; i < value.length; i++) {
          this.validateNode(schema.items, value[i], `${path}/${i}`, errors);
        }
      }
    }

    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      const record = value as Record<string, unknown>;
      if (schema.required) {
        for (const reqKey of schema.required) {
          if (!Object.prototype.hasOwnProperty.call(record, reqKey)) {
            errors.push({
              path: `${path}/${escapePointer(reqKey)}`,
              keyword: "required",
              message: `missing required property "${reqKey}"`
            });
          }
        }
      }

      const props = schema.properties || {};
      for (const key of Object.keys(record)) {
        const childPath = `${path}/${escapePointer(key)}`;
        if (Object.prototype.hasOwnProperty.call(props, key)) {
          this.validateNode(props[key], record[key], childPath, errors);
        } else if (schema.additionalProperties === false) {
          errors.push({
            path: childPath,
            keyword: "additionalProperties",
            message: `unexpected property "${key}"`
          });
        } else if (typeof schema.additionalProperties === "object") {
          this.validateNode(schema.additionalProperties, record[key], childPath, errors);
        }
      }
    }
  }
}
