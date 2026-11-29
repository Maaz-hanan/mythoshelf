import { readFileSync } from "node:fs";

// Loaded once at startup. Lines starting with # are comments.
const COMMON_PASSWORDS: ReadonlySet<string> = new Set(
  readFileSync(new URL("../../data/common-passwords.txt", import.meta.url), "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim().toLowerCase())
    .filter((line) => line.length > 0 && !line.startsWith("#")),
);

/**
 * Server-side password rules beyond length (length lives in the shared contract):
 * not a well-known password, not the user's own email/username, not one repeated character.
 * No forced mix of symbols or digits: length and unpredictability matter more than composition.
 * Returns a message for the user, or null when the password is acceptable.
 */
export function checkPasswordPolicy(
  password: string,
  identity: { email: string; username: string },
): string | null {
  const lowered = password.toLowerCase();
  const emailLocalPart = identity.email.split("@")[0] ?? "";

  if (COMMON_PASSWORDS.has(lowered)) return "This password is too common. Choose something less guessable.";
  if (lowered === identity.email || lowered === identity.username || lowered === emailLocalPart) {
    return "The password must not be the same as your email or username.";
  }
  if (new Set(password).size === 1) return "The password must not be one repeated character.";
  return null;
}
