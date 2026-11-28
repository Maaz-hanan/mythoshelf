import { rateLimit } from "express-rate-limit";
import { env } from "../config/env";
import { AppError } from "../utils/httpErrors";

/** Broad per-IP limit. Stricter limiters (login, uploads, ...) are added in later stages. */
export const globalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => env.NODE_ENV === "test",
  handler: (_req, _res, next) => {
    next(new AppError(429, "RATE_LIMITED", "Too many requests. Please slow down and try again."));
  },
});
