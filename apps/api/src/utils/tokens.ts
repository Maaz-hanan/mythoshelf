import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** 256 bits of randomness, URL-safe. Used for session, CSRF, reset and verification tokens. */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * sha256 hex digest. We store only this, so a leaked database does not leak usable tokens.
 * A fast hash is fine here (unlike passwords) because the input already has 256 bits of entropy.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Constant-time string comparison (does not leak how many leading characters matched). */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
