import type { Request } from "express";

/**
 * The id of the logged-in user, taken from the verified session (never from the request body or URL).
 * requireAuth runs before every handler that calls this, so a missing session is a programming error.
 */
export function currentUserId(req: Request): string {
  if (!req.auth) throw new Error("currentUserId called without requireAuth");
  return req.auth.userId;
}
