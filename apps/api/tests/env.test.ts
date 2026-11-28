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

  it("fails clearly when DATABASE_URL is missing", () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });

  it("rejects an invalid port", () => {
    expect(() => parseEnv({ DATABASE_URL: "postgresql://x", PORT: "99999" })).toThrow(/PORT/);
  });
});
