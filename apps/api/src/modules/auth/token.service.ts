import { env } from "../../config/env";
import { prisma } from "../../database/prisma";
import { AppError, validationError } from "../../utils/httpErrors";
import { hashPassword } from "../../utils/password";
import { generateToken, hashToken } from "../../utils/tokens";
import { sendMailSafely } from "../mail/mailer";
import { passwordResetEmail, verificationEmail } from "../mail/templates";
import { checkPasswordPolicy } from "./passwordPolicy";

const HOUR_MS = 60 * 60 * 1000;
const VERIFY_TTL_MS = 24 * HOUR_MS;
const RESET_TTL_MS = HOUR_MS;

const invalidToken = () => new AppError(400, "INVALID_TOKEN", "This link is invalid or has expired.");

// ───────── Email verification ─────────

/**
 * Creates a fresh verification link and emails it. Older unused links are marked used, so only the
 * newest link works. The raw token exists only in the email; the database keeps its hash.
 */
export async function sendVerificationEmail(user: { id: string; email: string }): Promise<void> {
  await prisma.emailVerificationToken.updateMany({
    where: { userId: user.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  const token = generateToken();
  await prisma.emailVerificationToken.create({
    data: {
      userId: user.id,
      email: user.email,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + VERIFY_TTL_MS),
    },
  });
  await sendMailSafely({
    to: user.email,
    ...verificationEmail(`${env.appBaseUrl}/verify-email?token=${token}`),
  });
}

export async function verifyEmail(token: string): Promise<void> {
  const row = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { email: true } } },
  });
  // The token is for one specific address; if the account's email changed since, it no longer counts.
  if (!row || row.usedAt || row.expiresAt.getTime() <= Date.now() || row.user.email !== row.email) {
    throw invalidToken();
  }

  await prisma.$transaction(async (tx) => {
    // Claim the token atomically: if two requests race, only one sees count === 1.
    const claimed = await tx.emailVerificationToken.updateMany({
      where: { id: row.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) throw invalidToken();
    await tx.user.updateMany({ where: { id: row.userId, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } });
  });
}

// ───────── Password reset ─────────

/**
 * Always completes the same way whether or not the email has an account (the route answers 202 either way).
 * The email itself is sent without waiting, so response time does not reveal whether an account exists.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true } });
  if (!user) return;

  await prisma.passwordResetToken.updateMany({
    where: { userId: user.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  const token = generateToken();
  await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) },
  });
  void sendMailSafely({ to: user.email, ...passwordResetEmail(`${env.appBaseUrl}/reset-password?token=${token}`) });
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const row = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, email: true, username: true } } },
  });
  if (!row || row.usedAt || row.expiresAt.getTime() <= Date.now()) throw invalidToken();

  // A too-weak password is rejected BEFORE the token is consumed, so the user can try again.
  const problem = checkPasswordPolicy(newPassword, { email: row.user.email, username: row.user.username });
  if (problem) throw validationError("Choose a stronger password.", [{ path: "newPassword", message: problem }]);

  const passwordHash = await hashPassword(newPassword);

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: row.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) throw invalidToken();

    await tx.user.update({ where: { id: row.userId }, data: { passwordHash } });
    // Whoever knew the old password (maybe an attacker) is logged out everywhere.
    await tx.userSession.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    // Any other outstanding reset links die too.
    await tx.passwordResetToken.updateMany({ where: { userId: row.userId, usedAt: null }, data: { usedAt: new Date() } });
  });
}

// ───────── Housekeeping ─────────

/** Deletes tokens that expired, or were used more than a day ago. Returns how many rows went. */
export async function deleteDeadTokens(): Promise<number> {
  const now = new Date();
  const cutoff = new Date(now.getTime() - 24 * HOUR_MS);
  const where = { OR: [{ expiresAt: { lt: now } }, { usedAt: { lt: cutoff } }] };
  const [verification, reset] = await Promise.all([
    prisma.emailVerificationToken.deleteMany({ where }),
    prisma.passwordResetToken.deleteMany({ where }),
  ]);
  return verification.count + reset.count;
}
