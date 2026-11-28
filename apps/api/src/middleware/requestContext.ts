import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import { logger } from "../config/logger";

/**
 * First middleware in the chain: gives every request a fresh id (never trusted from the client),
 * attaches a request-scoped logger, and logs one line when the response finishes.
 * Query strings are deliberately not logged (they can contain tokens).
 */
export const requestContext: RequestHandler = (req, res, next) => {
  const id = randomUUID();
  req.id = id;
  req.log = logger.child({ reqId: id });
  res.setHeader("X-Request-Id", id);

  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const durationMs = Math.round(Number(process.hrtime.bigint() - start) / 1e6);
    req.log.info(
      { method: req.method, path: req.path, status: res.statusCode, durationMs },
      "request completed",
    );
  });

  next();
};
