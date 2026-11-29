import { apiErrorBodySchema, type ErrorCode, type ErrorDetail } from "@mythoshelf/contracts";
import { z, type ZodType } from "zod";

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
  /**
   * A 401 normally means "your session ended", so the app clears its login state (see setUnauthenticatedHandler).
   * Pass false for calls where 401 is an expected answer (checking who is logged in, logging in).
   */
  handleUnauthenticated?: boolean;
};

/** Schema for responses with no body (204 No Content). */
export const noContentSchema = z.undefined();

// The CSRF token lives in memory only (never localStorage): a page reload fetches it again from /auth/me.
let csrfToken: string | null = null;
export function setCsrfToken(token: string | null) {
  csrfToken = token;
}

let unauthenticatedHandler: (() => void) | null = null;
/** Registered once at startup: what to do when any call learns the session is gone. */
export function setUnauthenticatedHandler(handler: (() => void) | null) {
  unauthenticatedHandler = handler;
}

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
 * State-changing requests automatically carry the CSRF token (X-CSRF-Token) once we are logged in.
 */
export async function apiRequest<T>(
  path: string,
  schema: ZodType<T>,
  options: RequestOptions = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const url = new URL(`/api/v1${path}`, window.location.origin).toString();

  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET" && csrfToken) headers["X-CSRF-Token"] = csrfToken;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: "include", // send the session cookie
      headers,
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
    if (response.status === 401 && options.handleUnauthenticated !== false) unauthenticatedHandler?.();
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
