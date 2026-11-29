import type { RequestHandler } from "express";
import { env } from "../config/env";
import { AppError } from "../utils/httpErrors";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF defence, layer 1: every state-changing request must name an allowed Origin.
 * Browsers always attach Origin to cross-site POST/PATCH/PUT/DELETE and a page cannot forge it,
 * so a request from evil.example is refused even though the browser would attach our cookie.
 * A request with no Origin at all is refused too (decision 2026-11-28); tools such as curl must send one.
 */
export const originCheck: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();
  const origin = req.get("origin");
  if (!origin || !env.webOrigins.includes(origin)) {
    return next(new AppError(403, "CSRF_INVALID", "Request origin is not allowed."));
  }
  next();
};
