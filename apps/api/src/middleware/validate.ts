import type { RequestHandler } from "express";
import type { ZodType } from "zod";

/**
 * Parses req.body with a Zod schema and replaces it with the cleaned result (trimmed, lowercased,
 * unknown keys rejected by .strict() schemas). A failure throws a ZodError, which the central error
 * handler turns into a 400 VALIDATION_ERROR envelope. Handlers can then trust req.body.
 * (Express 5: req.body is undefined when no JSON was sent, which also fails validation, as it should.)
 */
export function validateBody<T>(schema: ZodType<T>): RequestHandler {
  return (req, _res, next) => {
    req.body = schema.parse(req.body);
    next();
  };
}
