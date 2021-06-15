import { IncomingMessage, ServerResponse } from "http";
import { JsonSchema } from "./types";
import { SchemaValidator } from "./validator";

export type ValidatedHandler = (
  req: IncomingMessage,
  res: ServerResponse,
  body: unknown
) => void;

export interface MiddlewareOptions {
  maxBodyBytes?: number;
  validator?: SchemaValidator;
}

export function createJsonValidationMiddleware(
  schema: JsonSchema,
  handler: ValidatedHandler,
  options: MiddlewareOptions = {}
): (req: IncomingMessage, res: ServerResponse) => void {
  const maxBodyBytes = options.maxBodyBytes ?? 1024 * 1024;
  const validator = options.validator ?? new SchemaValidator();

  return (req: IncomingMessage, res: ServerResponse): void => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let aborted = false;

    req.on("data", (chunk: Buffer) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBodyBytes) {
        aborted = true;
        res.statusCode = 413;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: "payload_too_large", maxBodyBytes }));
        req.resume();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (aborted) return;
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (raw.length === 0) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: "empty_body" }));
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: "invalid_json" }));
        return;
      }

      const result = validator.validate(schema, parsed);
      if (!result.valid) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: "validation_failed", details: result.errors }));
        return;
      }

      handler(req, res, parsed);
    });
  };
}
