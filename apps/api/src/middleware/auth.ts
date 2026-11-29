import type { RequestHandler } from "express";
import { CSRF_HEADER_NAME, SESSION_COOKIE_NAME } from "../config/constants";
import { findActiveSession } from "../modules/auth/session.service";
import { AppError, unauthenticated } from "../utils/httpErrors";
import { safeEqual } from "../utils/tokens";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Reads the session cookie and, if it maps to a live session, sets req.auth.
 * Never rejects by itself: public routes use it too. Protected routes add requireAuth.
 */
export const loadSession: RequestHandler = async (req, _res, next) => {
  const token: unknown = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof token === "string" && token.length > 0 && token.length <= 200) {
    const session = await findActiveSession(token);
    if (session) {
      req.auth = { userId: session.userId, sessionId: session.id, csrfToken: session.csrfToken };
    }
  }
  next();
};

/** 401 unless a valid session was loaded. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.auth) return next(unauthenticated());
  next();
};

/**
 * CSRF defence, layer 2: state-changing requests must echo the session's CSRF token in a header.
 * Use after requireAuth. The token is only available to our own pages (via /auth/me or login).
 */
export const csrfProtect: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();
  const sent = req.get(CSRF_HEADER_NAME);
  if (!req.auth || !sent || !safeEqual(sent, req.auth.csrfToken)) {
    return next(new AppError(403, "CSRF_INVALID", "Missing or invalid CSRF token."));
  }
  next();
};
