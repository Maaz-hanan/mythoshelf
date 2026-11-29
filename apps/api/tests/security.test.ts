import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@mythoshelf/contracts";
import { checkPasswordPolicy } from "../src/modules/auth/passwordPolicy";
import { getDummyHash, hashPassword, verifyPassword } from "../src/utils/password";
import { generateToken, hashToken, safeEqual } from "../src/utils/tokens";

describe("tokens", () => {
  it("generates long, unique, URL-safe tokens", () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/); // 32 bytes in base64url
  });

  it("hashes deterministically to 64 hex characters and never returns the input", () => {
    const token = generateToken();
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(token)).not.toContain(token);
  });

  it("compares strings safely", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});

describe("password hashing", () => {
  it("produces a salted argon2id hash that verifies only the right password", async () => {
    const hash = await hashPassword("a-long-test-password");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hash, "a-long-test-password")).toBe(true);
    expect(await verifyPassword(hash, "a-long-test-passworD")).toBe(false);
    expect(await hashPassword("a-long-test-password")).not.toBe(hash); // random salt each time
  });

  it("returns false (does not throw) for a malformed stored hash", async () => {
    expect(await verifyPassword("not-a-hash", "whatever-password")).toBe(false);
  });

  it("has a dummy hash for unknown-email logins", async () => {
    expect((await getDummyHash()).startsWith("$argon2id$")).toBe(true);
  });
});

describe("password policy", () => {
  const who = { email: "ada@example.test", username: "ada_l" };

  it("accepts a long passphrase", () => {
    expect(checkPasswordPolicy("correct horse battery staple", who)).toBeNull();
  });

  it("is case-insensitive for common passwords", () => {
    expect(checkPasswordPolicy("PassWord123", who)).not.toBeNull();
  });

  it("rejects the email and its local part", () => {
    expect(checkPasswordPolicy("ada@example.test", who)).not.toBeNull();
    expect(checkPasswordPolicy("ada", who)).not.toBeNull();
  });

  it("rejects one repeated character", () => {
    expect(checkPasswordPolicy("kkkkkkkkkkkk", who)).not.toBeNull();
  });
});

describe("shared auth schemas", () => {
  const base = { email: "A@Example.test ", username: " Ada_L ", password: "a-long-test-password" };

  it("normalises email and username", () => {
    const parsed = registerSchema.parse(base);
    expect(parsed.email).toBe("a@example.test");
    expect(parsed.username).toBe("ada_l");
  });

  it("does not trim or alter the password", () => {
    expect(registerSchema.parse({ ...base, password: "  spaces around me  " }).password).toBe("  spaces around me  ");
  });

  it("rejects unknown keys", () => {
    expect(registerSchema.safeParse({ ...base, isAdmin: true }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@example.test", password: "x", extra: 1 }).success).toBe(false);
  });

  it("blocks reserved usernames", () => {
    for (const name of ["admin", "api", "me", "Settings"]) {
      expect(registerSchema.safeParse({ ...base, username: name }).success).toBe(false);
    }
  });
});
