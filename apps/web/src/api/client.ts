import { apiErrorBodySchema, type ErrorCode, type ErrorDetail } from "@mythoshelf/contracts";
import type { ZodType } from "zod";

/** Server error codes, plus two that only exist in the browser. */
export type ClientErrorCode = ErrorCode | "NETWORK_ERROR" | "UNKNOWN_ERROR";

/** Every failed API call becomes one of these, so UI code handles a single, predictable shape. */
export class ApiError extends Error {
  readonly status: number; // HTTP status; 0 means "no response at all"
  readonly code: ClientErrorCode;
  readonly details?: ErrorDetail[];
  readonly requestId?: string;
  readonly body: unknown; // raw parsed body, for callers that need it (e.g. health's 503)

  constructor(init: {
    status: number;
    code: ClientErrorCode;
    message: string;
    details?: ErrorDetail[];
    requestId?: string;
    body?: unknown;
  }) {
    super(init.message);
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.details = init.details;
    this.requestId = init.requestId;
    this.body = init.body;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
};

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * Calls the MythoShelf API (everything lives under /api/v1) and validates the response with a Zod
 * schema, so the rest of the app can trust the data's shape.
 * Stage 1 will add the CSRF header here for state-changing requests.
 */
export async function apiRequest<T>(
  path: string,
  schema: ZodType<T>,
  options: RequestOptions = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const url = new URL(`/api/v1${path}`, window.location.origin).toString();

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: "include", // send the session cookie (used from Stage 1)
      headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError({
      status: 0,
      code: "NETWORK_ERROR",
      message: "Could not reach the server. Check your connection and try again.",
    });
  }

  const json = await readJson(response);

  if (!response.ok) {
    const parsedError = apiErrorBodySchema.safeParse(json);
    if (parsedError.success) {
      const { code, message, details, requestId } = parsedError.data.error;
      throw new ApiError({ status: response.status, code, message, details, requestId, body: json });
    }
    throw new ApiError({
      status: response.status,
      code: "UNKNOWN_ERROR",
      message: `The server responded with an error (${response.status}).`,
      body: json,
    });
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError({
      status: response.status,
      code: "UNKNOWN_ERROR",
      message: "The server sent a response in an unexpected format.",
      body: json,
    });
  }
  return parsed.data;
}
