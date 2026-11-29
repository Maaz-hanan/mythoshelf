import { describe, expect, it } from "vitest";
import { parseEnv } from "../src/config/env";

describe("parseEnv", () => {
  it("applies defaults", () => {
    const env = parseEnv({ DATABASE_URL: "postgresql://x" });
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe("development");
    expect(env.webOrigins).toEqual(["http://localhost:5173"]);
  });

  it("splits several allowed origins", () => {
    const env = parseEnv({
      DATABASE_URL: "postgresql://x",
      WEB_ORIGIN: "http://a.test, http://b.test",
    });
    expect(env.webOrigins).toEqual(["http://a.test", "http://b.test"]);
  });

  it("defaults the session lifetime to 30 days and validates it", () => {
    expect(parseEnv({ DATABASE_URL: "postgresql://x" }).SESSION_TTL_DAYS).toBe(30);
    expect(parseEnv({ DATABASE_URL: "postgresql://x", SESSION_TTL_DAYS: "7" }).SESSION_TTL_DAYS).toBe(7);
    expect(() => parseEnv({ DATABASE_URL: "postgresql://x", SESSION_TTL_DAYS: "0" })).toThrow(/SESSION_TTL_DAYS/);
  });

  it("defaults mail settings to Mailpit and derives the email link base from WEB_ORIGIN", () => {
    const env = parseEnv({ DATABASE_URL: "postgresql://x", WEB_ORIGIN: "http://localhost:5173/" });
    expect(env.SMTP_HOST).toBe("localhost");
    expect(env.SMTP_PORT).toBe(1025);
    expect(env.appBaseUrl).toBe("http://localhost:5173");
    expect(parseEnv({ DATABASE_URL: "postgresql://x", APP_BASE_URL: "https://app.example.test/" }).appBaseUrl).toBe("https://app.example.test");
  });

  it("fails clearly when DATABASE_URL is missing", () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });

  it("rejects an invalid port", () => {
    expect(() => parseEnv({ DATABASE_URL: "postgresql://x", PORT: "99999" })).toThrow(/PORT/);
  });
});
