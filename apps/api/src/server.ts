import { createApp } from "./app";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { prisma } from "./database/prisma";
import { deleteExpiredSessions } from "./modules/auth/session.service";
import { deleteDeadTokens } from "./modules/auth/token.service";

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, "API listening");
});

// Housekeeping without a job queue: purge dead sessions and tokens at startup and then hourly.
async function purgeSessions() {
  try {
    const removed = (await deleteExpiredSessions()) + (await deleteDeadTokens());
    if (removed > 0) logger.info({ removed }, "expired sessions and tokens deleted");
  } catch (error) {
    logger.error({ err: error }, "session cleanup failed");
  }
}
void purgeSessions();
const purgeTimer = setInterval(() => void purgeSessions(), 60 * 60 * 1000);
purgeTimer.unref();

function shutdown(signal: string) {
  logger.info({ signal }, "shutting down");
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
