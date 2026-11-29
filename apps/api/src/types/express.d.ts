import type { Logger } from "pino";

declare global {
  namespace Express {
    interface Request {
      /** Correlation id, also returned in the X-Request-Id header. */
      id: string;
      /** Logger that already includes the request id. */
      log: Logger;
      /**
       * The verified session, set by loadSession. Undefined = not logged in.
       * This is the ONLY place a user's identity comes from; never read a user id from body/query/params.
       */
      auth?: {
        userId: string;
        sessionId: string;
        csrfToken: string;
      };
    }
  }
}

export {};
