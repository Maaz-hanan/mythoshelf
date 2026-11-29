import { SESSION_TOUCH_INTERVAL_MS } from "../../config/constants";
import { env } from "../../config/env";
import { prisma } from "../../database/prisma";
import { generateToken, hashToken } from "../../utils/tokens";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Creates a session row and returns the raw cookie token (shown once, never stored) plus the CSRF token. */
export async function createSession(userId: string, userAgent: string | undefined) {
  const token = generateToken();
  const csrfToken = generateToken();
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_DAYS * DAY_MS);

  await prisma.userSession.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      csrfToken,
      userAgent: userAgent?.slice(0, 200),
      expiresAt,
    },
  });

  return { token, csrfToken, expiresAt };
}

/** Looks a cookie token up by its hash. Returns null if unknown, revoked or expired. */
export async function findActiveSession(token: string) {
  const session = await prisma.userSession.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, userId: true, csrfToken: true, expiresAt: true, revokedAt: true, lastSeenAt: true },
  });
  if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) return null;

  if (Date.now() - session.lastSeenAt.getTime() > SESSION_TOUCH_INTERVAL_MS) {
    await prisma.userSession.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
  }
  return session;
}

export async function revokeSession(sessionId: string) {
  await prisma.userSession.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/** Revokes every live session of a user, optionally keeping one (used by password change in zip 08). */
export async function revokeUserSessions(userId: string, exceptSessionId?: string) {
  await prisma.userSession.updateMany({
    where: { userId, revokedAt: null, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
    data: { revokedAt: new Date() },
  });
}

/** Housekeeping: deletes sessions that expired or were revoked more than a day ago. Returns how many. */
export async function deleteExpiredSessions(): Promise<number> {
  const cutoff = new Date(Date.now() - DAY_MS);
  const result = await prisma.userSession.deleteMany({
    where: { OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { lt: cutoff } }] },
  });
  return result.count;
}
