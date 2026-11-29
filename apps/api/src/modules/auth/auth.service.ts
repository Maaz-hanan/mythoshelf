import type { ErrorDetail, LoginInput, RegisterInput } from "@mythoshelf/contracts";
import { prisma } from "../../database/prisma";
import { AppError, notFound, validationError } from "../../utils/httpErrors";
import { getDummyHash, hashPassword, verifyPassword } from "../../utils/password";
import { checkPasswordPolicy } from "./passwordPolicy";
import { createSession } from "./session.service";

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

/**
 * Creates the account, its default preferences and a first session.
 * NOTE (zip 07): the account starts unverified; the verification email arrives with zip 08.
 */
export async function registerUser(input: RegisterInput, userAgent: string | undefined) {
  const problem = checkPasswordPolicy(input.password, { email: input.email, username: input.username });
  if (problem) throw validationError("Choose a stronger password.", [{ path: "password", message: problem }]);

  const [emailOwner, usernameOwner] = await Promise.all([
    prisma.user.findUnique({ where: { email: input.email }, select: { id: true } }),
    prisma.user.findUnique({ where: { username: input.username }, select: { id: true } }),
  ]);
  const taken: ErrorDetail[] = [];
  if (emailOwner) taken.push({ path: "email", message: "An account with this email already exists." });
  if (usernameOwner) taken.push({ path: "username", message: "This username is already taken." });
  if (taken.length > 0) throw new AppError(409, "CONFLICT", "That email or username is already in use.", taken);

  const passwordHash = await hashPassword(input.password);

  try {
    const user = await prisma.user.create({
      data: {
        email: input.email,
        username: input.username,
        passwordHash,
        displayName: input.displayName ?? input.username,
        preference: { create: {} }, // all defaults
      },
    });
    const session = await createSession(user.id, userAgent);
    return { user, session };
  } catch (error) {
    // Two sign-ups racing past the checks above: the database unique index is the real guard.
    if (isUniqueViolation(error)) {
      throw new AppError(409, "CONFLICT", "That email or username is already in use.");
    }
    throw error;
  }
}

/** Same error and same amount of work for "unknown email" and "wrong password". */
export async function loginUser(input: LoginInput, userAgent: string | undefined) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const hash = user?.passwordHash ?? (await getDummyHash());
  const passwordOk = await verifyPassword(hash, input.password);

  if (!user || !passwordOk) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
  }

  const session = await createSession(user.id, userAgent);
  return { user, session };
}

export async function getAccount(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { preference: true } });
  if (!user) throw notFound("Account not found."); // session pointed at a deleted user
  return user;
}
