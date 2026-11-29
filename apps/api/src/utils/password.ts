import * as argon2Namespace from "argon2";
import { env } from "../config/env";

// The package is CommonJS; depending on how Node/tsx wraps it, the functions are either on the
// namespace or on `.default`. This line accepts both. (If your install only needs one, we can simplify.)
type Argon2 = typeof argon2Namespace;
const argon2: Argon2 = (argon2Namespace as unknown as { default?: Argon2 }).default ?? argon2Namespace;

// Explicit parameters, so security does not depend on a library default we have not verified.
// Production: memory 19 MiB, 2 passes, 1 lane (the OWASP minimum recommendation for Argon2id).
// Tests use a deliberately weak setting so hundreds of hashes do not slow the suite.
const COST =
  env.NODE_ENV === "test"
    ? { memoryCost: 1024, timeCost: 1, parallelism: 1 }
    : { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id, ...COST });
}

/** Returns false (never throws) for a wrong password or a malformed stored hash. */
export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

let dummyHash: Promise<string> | undefined;

/**
 * A real hash of a throwaway password. Login verifies against it when the email is unknown, so an
 * unknown email costs the same time as a wrong password and cannot be told apart by timing.
 */
export function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword("not-a-real-account-password");
  return dummyHash;
}
