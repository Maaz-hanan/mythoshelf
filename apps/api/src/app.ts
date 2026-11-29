import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler, routeNotFound } from "./middleware/errorHandler";
import { globalRateLimiter } from "./middleware/rateLimit";
import { requestContext } from "./middleware/requestContext";
import { apiRouter } from "./routes";

/** Builds the Express app without starting it, so tests can import it directly. */
export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(requestContext);
  app.use(helmet());
  app.use(cors({ origin: env.webOrigins, credentials: true }));
  app.use(globalRateLimiter);
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser()); // fills req.cookies; the session cookie is read from there

  app.use("/api/v1", apiRouter);

  app.use(routeNotFound);
  app.use(errorHandler);

  return app;
}
