import type { Logger } from "pino";

declare global {
  namespace Express {
    interface Request {
      /** Correlation id, also returned in the X-Request-Id header. */
      id: string;
      /** Logger that already includes the request id. */
      log: Logger;
    }
  }
}

export {};
