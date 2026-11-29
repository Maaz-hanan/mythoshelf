import type { Request } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { env } from "../config/env";
import { AppError } from "../utils/httpErrors";

const rateLimited = () =>
  new AppError(429, "RATE_LIMITED", "Too many attempts. Please wait a few minutes and try again.");

/** The email from the raw body (not yet validated), lowercased; "-" when absent. */
function emailFromBody(req: Request): string {
  const email: unknown = req.body?.email;
  return typeof email === "string" ? email.trim().toLowerCase().slice(0, 254) : "-";
}

/**
 * Login: 10 FAILED attempts per 15 minutes per (IP, email) pair. Successful logins are not counted.
 * Keying on the pair means a stranger who spams your email from their own IP cannot lock you out.
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? "unknown")}|${emailFromBody(req)}`,
  handler: (_req, _res, next) => next(rateLimited()),
});

/** Registration (and, from zip 08, forgot-password): 10 per hour per IP. Relaxed in tests. */
export const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.NODE_ENV === "test" ? 10_000 : 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? "unknown"),
  handler: (_req, _res, next) => next(rateLimited()),
});

/** Emails we send on request (forgot-password, resend-verification): 5 per hour per IP. Relaxed in tests. */
export const mailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.NODE_ENV === "test" ? 10_000 : 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? "unknown"),
  handler: (_req, _res, next) => next(rateLimited()),
});

/**
 * Actions that re-check the password of an ALREADY logged-in user (change password, delete account):
 * 10 failures per 15 minutes per user, so a stolen session cannot be used to guess the password.
 * Use after requireAuth.
 */
export const sensitiveActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `user:${req.auth?.userId ?? ipKeyGenerator(req.ip ?? "unknown")}`,
  handler: (_req, _res, next) => next(rateLimited()),
});
