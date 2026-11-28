import type { ErrorCode, ErrorDetail } from "@mythoshelf/contracts";

/** An error we expect and know how to describe to the client. */
export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details?: ErrorDetail[];

  constructor(status: number, code: ErrorCode, message: string, details?: ErrorDetail[]) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const notFound = (message = "Resource not found.") =>
  new AppError(404, "NOT_FOUND", message);
export const unauthenticated = (message = "Authentication required.") =>
  new AppError(401, "UNAUTHENTICATED", message);
export const forbidden = (message = "You are not allowed to do that.") =>
  new AppError(403, "FORBIDDEN", message);
export const conflict = (message: string) => new AppError(409, "CONFLICT", message);
export const validationError = (message: string, details?: ErrorDetail[]) =>
  new AppError(400, "VALIDATION_ERROR", message, details);
