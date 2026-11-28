import type { ErrorRequestHandler, RequestHandler, Response } from "express";
import { ZodError } from "zod";
import type { ErrorCode, ErrorDetail } from "@mythoshelf/contracts";
import { AppError, notFound } from "../utils/httpErrors";

function sendError(
  res: Response,
  requestId: string | undefined,
  status: number,
  code: ErrorCode,
  message: string,
  details?: ErrorDetail[],
) {
  res.status(status).json({ error: { code, message, ...(details ? { details } : {}), requestId } });
}

/** Catches requests that matched no route. */
export const routeNotFound: RequestHandler = (_req, _res, next) => {
  next(notFound("Route not found."));
};

/**
 * The single place where errors become HTTP responses.
 * Unknown errors are logged in full but only a generic message is sent to the client.
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const requestId = req.id;

  if (err instanceof AppError) {
    return sendError(res, requestId, err.status, err.code, err.message, err.details);
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.map(String).join("."),
      message: issue.message,
    }));
    return sendError(res, requestId, 400, "VALIDATION_ERROR", "Request validation failed.", details);
  }

  // Errors raised by the JSON body parser
  if (err?.type === "entity.parse.failed") {
    return sendError(res, requestId, 400, "VALIDATION_ERROR", "Request body is not valid JSON.");
  }
  if (err?.type === "entity.too.large") {
    return sendError(res, requestId, 413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
  }

  req.log?.error({ err }, "unhandled error");
  return sendError(res, requestId, 500, "INTERNAL_ERROR", "Something went wrong on our side.");
};
