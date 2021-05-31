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
