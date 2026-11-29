import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { apiErrorBodySchema, meResponseSchema, sessionResponseSchema } from "@mythoshelf/contracts";
import { createApp } from "../src/app";
import { prisma } from "../src/database/prisma";
import { deleteExpiredSessions } from "../src/modules/auth/session.service";
import { hashToken } from "../src/utils/tokens";
import {
  COOKIE_NAME,
  ORIGIN,
  newAccount,
  registerAgent,
  resetUsers,
  sessionTokenFrom,
} from "./helpers";

beforeEach(resetUsers);
afterAll(async () => {
  await resetUsers();
  await prisma.$disconnect();
});

const errorCode = (body: unknown) => apiErrorBodySchema.parse(body).error.code;

describe("POST /auth/register", () => {
  it("creates the account, a session cookie and a CSRF token", async () => {
    const account = newAccount({ email: "  MiXeD@Example.TEST ", username: "  Mixed_Case " });
    const res = await request(createApp()).post("/api/v1/auth/register").set("Origin", ORIGIN).send(account);

    expect(res.status).toBe(201);
    const body = sessionResponseSchema.parse(res.body);
    expect(body.data.user.email).toBe("mixed@example.test"); // trimmed + lowercased
    expect(body.data.user.username).toBe("mixed_case");
    expect(body.data.user.emailVerified).toBe(false);
    expect(body.data.user.profileVisibility).toBe("PRIVATE"); // private by default
    expect(body.data.csrfToken.length).toBeGreaterThan(20);

    const cookie = (res.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith(COOKIE_NAME));
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/");
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("never returns the password or its hash, and stores an argon2id hash", async () => {
    const account = newAccount();
    const res = await request(createApp()).post("/api/v1/auth/register").set("Origin", ORIGIN).send(account);

    const text = JSON.stringify(res.body);
    expect(text).not.toContain(account.password);
    expect(text).not.toContain("passwordHash");
    expect(text).not.toContain("$argon2");

    const row = await prisma.user.findUniqueOrThrow({ where: { email: account.email } });
    expect(row.passwordHash.startsWith("$argon2id$")).toBe(true);
    expect(row.passwordHash).not.toContain(account.password);
  });

  it("creates default preferences", async () => {
    const { user } = await registerAgent();
    const prefs = await prisma.userPreference.findUniqueOrThrow({ where: { userId: user.id } });
    expect(prefs).toMatchObject({ showPosters: true, defaultLibraryView: "GRID", publicStatsEnabled: false });
  });

  it("stores only a hash of the session token", async () => {
    const res = await request(createApp()).post("/api/v1/auth/register").set("Origin", ORIGIN).send(newAccount());
    const token = sessionTokenFrom(res.headers["set-cookie"] as unknown as string[]);
    expect(token).toBeTruthy();

    const rows = await prisma.userSession.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.tokenHash).toBe(hashToken(token!));
    expect(rows[0]?.tokenHash).not.toBe(token);
  });

  it("rejects a duplicate email and a duplicate username with 409 and field details", async () => {
    const first = await registerAgent();
    const app = createApp();

    const sameEmail = await request(app)
      .post("/api/v1/auth/register")
      .set("Origin", ORIGIN)
      .send(newAccount({ email: first.account.email }));
    expect(sameEmail.status).toBe(409);
    expect(errorCode(sameEmail.body)).toBe("CONFLICT");
    expect(sameEmail.body.error.details[0].path).toBe("email");

    const sameUsername = await request(app)
      .post("/api/v1/auth/register")
      .set("Origin", ORIGIN)
      .send(newAccount({ username: first.account.username.toUpperCase() })); // case-insensitive
    expect(sameUsername.status).toBe(409);
    expect(sameUsername.body.error.details[0].path).toBe("username");
  });

  it.each([
    ["too short", { password: "short" }, "password"],
    ["too long", { password: "x".repeat(129) }, "password"],
    ["a common password", { password: "password123" }, "password"],
    ["one repeated character", { password: "zzzzzzzzzzzz" }, "password"],
    ["a bad email", { email: "not-an-email" }, "email"],
    ["a reserved username", { username: "admin" }, "username"],
    ["a too-short username", { username: "ab" }, "username"],
    ["a username with a dash", { username: "bad-name" }, "username"],
  ])("rejects %s with 400 VALIDATION_ERROR", async (_label, overrides, field) => {
    const res = await request(createApp())
      .post("/api/v1/auth/register")
      .set("Origin", ORIGIN)
      .send(newAccount(overrides));

    expect(res.status).toBe(400);
    expect(errorCode(res.body)).toBe("VALIDATION_ERROR");
    expect(res.body.error.details.some((d: { path: string }) => d.path === field)).toBe(true);
    expect(await prisma.user.count()).toBe(0);
  });

  it("rejects a password equal to the account's own email", async () => {
    const account = newAccount();
    const res = await request(createApp())
      .post("/api/v1/auth/register")
      .set("Origin", ORIGIN)
      .send({ ...account, password: account.email });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe("password");
  });

  it("rejects unknown fields so a client cannot set things like profileVisibility", async () => {
    const res = await request(createApp())
      .post("/api/v1/auth/register")
      .set("Origin", ORIGIN)
      .send({ ...newAccount(), profileVisibility: "PUBLIC", emailVerifiedAt: new Date().toISOString() });
    expect(res.status).toBe(400);
    expect(await prisma.user.count()).toBe(0);
  });
});

describe("POST /auth/login", () => {
  it("logs in with correct credentials and issues a new session each time", async () => {
    const { account } = await registerAgent();
    const app = createApp();

    const a = await request(app).post("/api/v1/auth/login").set("Origin", ORIGIN).send({ email: account.email, password: account.password });
    const b = await request(app).post("/api/v1/auth/login").set("Origin", ORIGIN).send({ email: account.email, password: account.password });

    expect(a.status).toBe(200);
    sessionResponseSchema.parse(a.body);
    const tokenA = sessionTokenFrom(a.headers["set-cookie"] as unknown as string[]);
    const tokenB = sessionTokenFrom(b.headers["set-cookie"] as unknown as string[]);
    expect(tokenA).not.toBe(tokenB);
    expect(await prisma.userSession.count()).toBe(3); // register + two logins
  });

  it("accepts the email in any letter case", async () => {
    const { account } = await registerAgent();
    const res = await request(createApp())
      .post("/api/v1/auth/login")
      .set("Origin", ORIGIN)
      .send({ email: account.email.toUpperCase(), password: account.password });
    expect(res.status).toBe(200);
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    const { account } = await registerAgent();
    const app = createApp();

    const wrongPassword = await request(app).post("/api/v1/auth/login").set("Origin", ORIGIN).send({ email: account.email, password: "wrong-password-123" });
    const unknownEmail = await request(app).post("/api/v1/auth/login").set("Origin", ORIGIN).send({ email: "nobody@example.test", password: "wrong-password-123" });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(errorCode(wrongPassword.body)).toBe("INVALID_CREDENTIALS");
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
    expect(wrongPassword.headers["set-cookie"]).toBeUndefined();
  });

  it("locks out after 10 failed attempts for the same email (429), without affecting other emails", async () => {
    const { account } = await registerAgent();
    const app = createApp();
    const attempt = (email: string) =>
      request(app).post("/api/v1/auth/login").set("Origin", ORIGIN).send({ email, password: "wrong-password-123" });

    for (let i = 0; i < 10; i += 1) expect((await attempt(account.email)).status).toBe(401);
    const blocked = await attempt(account.email);
    expect(blocked.status).toBe(429);
    expect(errorCode(blocked.body)).toBe("RATE_LIMITED");

    expect((await attempt(newAccount().email)).status).toBe(401); // a different email is not blocked
  });
});

describe("GET /auth/me", () => {
  it("returns 401 UNAUTHENTICATED without a session", async () => {
    const res = await request(createApp()).get("/api/v1/auth/me");
    expect(res.status).toBe(401);
    expect(errorCode(res.body)).toBe("UNAUTHENTICATED");
  });

  it("returns the account, preferences and CSRF token for a valid session", async () => {
    const { agent, account, csrfToken } = await registerAgent();
    const res = await agent.get("/api/v1/auth/me");

    expect(res.status).toBe(200);
    const body = meResponseSchema.parse(res.body);
    expect(body.data.user.email).toBe(account.email);
    expect(body.data.preferences.defaultLibraryView).toBe("GRID");
    expect(body.data.csrfToken).toBe(csrfToken);
  });

  it("rejects a made-up session cookie", async () => {
    const res = await request(createApp()).get("/api/v1/auth/me").set("Cookie", `${COOKIE_NAME}=not-a-real-token`);
    expect(res.status).toBe(401);
  });

  it("rejects an expired session", async () => {
    const { agent, user } = await registerAgent();
    await prisma.userSession.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await agent.get("/api/v1/auth/me")).status).toBe(401);
  });

  it("sets the session expiry about 30 days ahead", async () => {
    const { user } = await registerAgent();
    const session = await prisma.userSession.findFirstOrThrow({ where: { userId: user.id } });
    const days = (session.expiresAt.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThan(30.1);
  });
});

describe("POST /auth/logout and CSRF protection", () => {
  it("refuses logout without a CSRF token (403 CSRF_INVALID) and keeps the session alive", async () => {
    const { agent } = await registerAgent();
    const res = await agent.post("/api/v1/auth/logout").set("Origin", ORIGIN);
    expect(res.status).toBe(403);
    expect(errorCode(res.body)).toBe("CSRF_INVALID");
    expect((await agent.get("/api/v1/auth/me")).status).toBe(200);
  });

  it("refuses logout with a wrong CSRF token", async () => {
    const { agent } = await registerAgent();
    const res = await agent.post("/api/v1/auth/logout").set("Origin", ORIGIN).set("X-CSRF-Token", "wrong");
    expect(res.status).toBe(403);
  });

  it("refuses logout from a foreign origin even with the right token", async () => {
    const { agent, csrfToken } = await registerAgent();
    const res = await agent.post("/api/v1/auth/logout").set("Origin", "https://evil.example").set("X-CSRF-Token", csrfToken);
    expect(res.status).toBe(403);
    expect(errorCode(res.body)).toBe("CSRF_INVALID");
  });

  it("refuses a state-changing request that has no Origin header", async () => {
    const res = await request(createApp()).post("/api/v1/auth/login").send({ email: "a@example.test", password: "x" });
    expect(res.status).toBe(403);
    expect(errorCode(res.body)).toBe("CSRF_INVALID");
  });

  it("logs out with a valid token: 204, session revoked, old cookie no longer works", async () => {
    const { agent, csrfToken, user } = await registerAgent();
    const res = await agent.post("/api/v1/auth/logout").set("Origin", ORIGIN).set("X-CSRF-Token", csrfToken);

    expect(res.status).toBe(204);
    expect((await agent.get("/api/v1/auth/me")).status).toBe(401);
    const session = await prisma.userSession.findFirstOrThrow({ where: { userId: user.id } });
    expect(session.revokedAt).not.toBeNull();
  });

  it("rejects logout when not logged in (401)", async () => {
    const res = await request(createApp()).post("/api/v1/auth/logout").set("Origin", ORIGIN);
    expect(res.status).toBe(401);
  });

  it("does not let one user's CSRF token work for another user's session", async () => {
    const alice = await registerAgent();
    const bob = await registerAgent();
    const res = await alice.agent.post("/api/v1/auth/logout").set("Origin", ORIGIN).set("X-CSRF-Token", bob.csrfToken);
    expect(res.status).toBe(403);
  });
});

describe("session housekeeping", () => {
  it("deletes expired sessions and keeps live ones", async () => {
    const { user } = await registerAgent();
    await registerAgent(); // a second user with a live session
    await prisma.userSession.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });

    expect(await deleteExpiredSessions()).toBe(1);
    expect(await prisma.userSession.count()).toBe(1);
  });
});

describe("account deletion cascade (database level)", () => {
  it("removes sessions and preferences when the user row is deleted", async () => {
    const { user } = await registerAgent();
    await prisma.user.delete({ where: { id: user.id } });
    expect(await prisma.userSession.count()).toBe(0);
    expect(await prisma.userPreference.count()).toBe(0);
  });
});
