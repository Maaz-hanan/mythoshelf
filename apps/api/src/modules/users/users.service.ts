import type { UpdatePreferencesInput, UpdateProfileInput } from "@mythoshelf/contracts";
import { prisma } from "../../database/prisma";
import { AppError, notFound, validationError } from "../../utils/httpErrors";
import { hashPassword, verifyPassword } from "../../utils/password";
import { checkPasswordPolicy } from "../auth/passwordPolicy";
import { revokeUserSessions } from "../auth/session.service";

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

const usernameTaken = () =>
  new AppError(409, "CONFLICT", "That username is already taken.", [
    { path: "username", message: "This username is already taken." },
  ]);

async function getUserOrThrow(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw notFound("Account not found."); // the session outlived its user
  return user;
}

/** Applies only the fields that were sent. `userId` comes from the verified session, never from the body. */
export async function updateProfile(userId: string, input: UpdateProfileInput) {
  if (input.username !== undefined) {
    const owner = await prisma.user.findUnique({ where: { username: input.username }, select: { id: true } });
    if (owner && owner.id !== userId) throw usernameTaken();
  }
  try {
    return await prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
        ...(input.bio !== undefined ? { bio: input.bio === null || input.bio === "" ? null : input.bio } : {}),
        ...(input.username !== undefined ? { username: input.username } : {}),
        ...(input.profileVisibility !== undefined ? { profileVisibility: input.profileVisibility } : {}),
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw usernameTaken(); // two renames racing for one name
    throw error;
  }
}

export async function changePassword(
  userId: string,
  currentSessionId: string,
  currentPassword: string,
  newPassword: string,
) {
  const user = await getUserOrThrow(userId);

  // 400, not 401: the web app treats 401 as "you are logged out".
  if (!(await verifyPassword(user.passwordHash, currentPassword))) {
    throw validationError("Your current password is incorrect.", [
      { path: "currentPassword", message: "Incorrect password." },
    ]);
  }
  if (currentPassword === newPassword) {
    throw validationError("Choose a different password.", [
      { path: "newPassword", message: "The new password must differ from the current one." },
    ]);
  }
  const problem = checkPasswordPolicy(newPassword, { email: user.email, username: user.username });
  if (problem) throw validationError("Choose a stronger password.", [{ path: "newPassword", message: problem }]);

  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword) } });
  // Every OTHER device is logged out; this one stays.
  await revokeUserSessions(userId, currentSessionId);
}

export async function getPreferences(userId: string) {
  return prisma.userPreference.findUnique({ where: { userId } });
}

export async function updatePreferences(userId: string, input: UpdatePreferencesInput) {
  return prisma.userPreference.upsert({ where: { userId }, create: { userId, ...input }, update: input });
}

/**
 * Deletes the account. Every row the user owns goes with it (sessions, preferences, tokens, genres;
 * later media, collections, ...) through ON DELETE CASCADE; see docs/DATABASE_SCHEMA.md section 5.
 * Cloudinary assets will be collected and removed here once uploads exist (Stage 3).
 */
export async function deleteAccount(userId: string, password: string) {
  const user = await getUserOrThrow(userId);
  if (!(await verifyPassword(user.passwordHash, password))) {
    throw validationError("Your password is incorrect.", [{ path: "password", message: "Incorrect password." }]);
  }
  await prisma.user.delete({ where: { id: userId } });
}
