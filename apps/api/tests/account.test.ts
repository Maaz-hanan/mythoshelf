import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { apiErrorBodySchema, meResponseSchema, preferencesResponseSchema, userResponseSchema } from "@mythoshelf/contracts";
import { createApp } from "../src/app";
import { prisma } from "../src/database/prisma";
import { COOKIE_NAME, ORIGIN, STRONG_PASSWORD, registerAgent, resetUsers } from "./helpers";
import { clearOutbox } from "./mailHelpers";

beforeEach(async () => {
  await resetUsers();
  clearOutbox();
});
afterAll(async () => {
  await resetUsers();
  await prisma.$disconnect();
});

const code = (body: unknown) => apiErrorBodySchema.parse(body).error.code;

type Registered = Awaited<ReturnType<typeof registerAgent>>;
const patchMe = (u: Registered, body: unknown) =>
  u.agent.patch("/api/v1/users/me").set("Origin", ORIGIN).set("X-CSRF-Token", u.csrfToken).send(body as object);

describe("PATCH /users/me", () => {
  it("needs a session (401) and a CSRF token (403)", async () => {
    const anon = await request(createApp()).patch("/api/v1/users/me").set("Origin", ORIGIN).send({ bio: "x" });
    expect(anon.status).toBe(401);

    const u = await registerAgent();
    const noCsrf = await u.agent.patch("/api/v1/users/me").set("Origin", ORIGIN).send({ bio: "x" });
    expect(noCsrf.status).toBe(403);
  });

  it("updates display name, bio, username and visibility, and /auth/me reflects it", async () => {
    const u = await registerAgent();
    const res = await patchMe(u, { displayName: "  Ada  ", bio: "  Loves anime  ", username: "New_Name_1", profileVisibility: "PUBLIC" });

    expect(res.status).toBe(200);
    const { user } = userResponseSchema.parse(res.body).data;
    expect(user).toMatchObject({ displayName: "Ada", bio: "Loves anime", username: "new_name_1", profileVisibility: "PUBLIC" });

    const me = meResponseSchema.parse((await u.agent.get("/api/v1/auth/me")).body);
    expect(me.data.user.username).toBe("new_name_1");
  });

  it("clears the bio with null or an empty string", async () => {
    const u = await registerAgent();
    await patchMe(u, { bio: "something" });
    expect((await patchMe(u, { bio: "" })).body.data.user.bio).toBeNull();
    await patchMe(u, { bio: "again" });
    expect((await patchMe(u, { bio: null })).body.data.user.bio).toBeNull();
  });

  it("rejects a username that is taken (409) or reserved (400), and keeps your own name allowed", async () => {
    const a = await registerAgent();
    const b = await registerAgent();

    const taken = await patchMe(b, { username: a.account.username });
    expect(taken.status).toBe(409);
    expect(taken.body.error.details[0].path).toBe("username");

    expect((await patchMe(b, { username: "admin" })).status).toBe(400);
    expect((await patchMe(b, { username: b.account.username })).status).toBe(200); // unchanged name is fine
  });

  it("rejects fields that must not be changed here (mass assignment) and empty bodies", async () => {
    const u = await registerAgent();
    for (const body of [
      { email: "hacker@example.test" },
      { passwordHash: "x" },
      { id: "00000000-0000-0000-0000-000000000000" },
      { emailVerifiedAt: new Date().toISOString() },
      {},
    ]) {
      const res = await patchMe(u, body);
      expect(res.status).toBe(400);
      expect(code(res.body)).toBe("VALIDATION_ERROR");
    }
    const row = await prisma.user.findUniqueOrThrow({ where: { id: u.user.id } });
    expect(row.email).toBe(u.account.email);
    expect(row.emailVerifiedAt).toBeNull();
  });

  it("only ever changes the logged-in user, never another", async () => {
    const a = await registerAgent();
    const b = await registerAgent();
    await patchMe(a, { displayName: "Changed by A", id: b.user.id }); // id is rejected...
    await patchMe(a, { displayName: "Changed by A" }); // ...and this touches only A
    const rowB = await prisma.user.findUniqueOrThrow({ where: { id: b.user.id } });
    expect(rowB.displayName).toBe("Test User");
  });

  it("validates lengths", async () => {
    const u = await registerAgent();
    expect((await patchMe(u, { displayName: "" })).status).toBe(400);
    expect((await patchMe(u, { displayName: "x".repeat(51) })).status).toBe(400);
    expect((await patchMe(u, { bio: "x".repeat(501) })).status).toBe(400);
    expect((await patchMe(u, { profileVisibility: "FRIENDS" })).status).toBe(400);
  });
});

describe("PATCH /users/me/password", () => {
  const change = (u: Registered, body: unknown) =>
    u.agent.patch("/api/v1/users/me/password").set("Origin", ORIGIN).set("X-CSRF-Token", u.csrfToken).send(body as object);

  it("rejects a wrong current password with 400 (not 401) and changes nothing", async () => {
    const u = await registerAgent();
    const res = await change(u, { currentPassword: "wrong-password-1", newPassword: "Brand-new passphrase 42" });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe("currentPassword");

    const login = await request(createApp()).post("/api/v1/auth/login").set("Origin", ORIGIN).send({ email: u.account.email, password: STRONG_PASSWORD });
    expect(login.status).toBe(200);
  });

  it("changes the password, keeps this session, and logs out the other devices", async () => {
    const u = await registerAgent();
    const other = request.agent(createApp());
    await other.post("/api/v1/auth/login").set("Origin", ORIGIN).send({ email: u.account.email, password: STRONG_PASSWORD });
    expect((await other.get("/api/v1/auth/me")).status).toBe(200);

    const res = await change(u, { currentPassword: STRONG_PASSWORD, newPassword: "Brand-new passphrase 42" });
    expect(res.status).toBe(204);

    expect((await u.agent.get("/api/v1/auth/me")).status).toBe(200); // this device stays logged in
    expect((await other.get("/api/v1/auth/me")).status).toBe(401); // the other one is out

    const app = createApp();
    const body = (password: string) => ({ email: u.account.email, password });
    expect((await request(app).post("/api/v1/auth/login").set("Origin", ORIGIN).send(body(STRONG_PASSWORD))).status).toBe(401);
    expect((await request(app).post("/api/v1/auth/login").set("Origin", ORIGIN).send(body("Brand-new passphrase 42"))).status).toBe(200);
  });

  it("rejects the same password, a weak password, and a missing CSRF token", async () => {
    const u = await registerAgent();
    expect((await change(u, { currentPassword: STRONG_PASSWORD, newPassword: STRONG_PASSWORD })).status).toBe(400);
    expect((await change(u, { currentPassword: STRONG_PASSWORD, newPassword: "password123" })).status).toBe(400);
    const noCsrf = await u.agent.patch("/api/v1/users/me/password").set("Origin", ORIGIN).send({ currentPassword: STRONG_PASSWORD, newPassword: "Brand-new passphrase 42" });
    expect(noCsrf.status).toBe(403);
  });

  it("locks out after 10 wrong current passwords (429)", async () => {
    const u = await registerAgent();
    for (let i = 0; i < 10; i += 1) {
      expect((await change(u, { currentPassword: "wrong-password-1", newPassword: "Brand-new passphrase 42" })).status).toBe(400);
    }
    const blocked = await change(u, { currentPassword: STRONG_PASSWORD, newPassword: "Brand-new passphrase 42" });
    expect(blocked.status).toBe(429);
  });
});

describe("preferences", () => {
  const patchPrefs = (u: Registered, body: unknown) =>
    u.agent.patch("/api/v1/users/me/preferences").set("Origin", ORIGIN).set("X-CSRF-Token", u.csrfToken).send(body as object);

  it("returns defaults, updates only the fields sent, and persists them", async () => {
    const u = await registerAgent();
    const defaults = preferencesResponseSchema.parse((await u.agent.get("/api/v1/users/me/preferences")).body);
    expect(defaults.data).toEqual({ showPosters: true, defaultLibraryView: "GRID", publicStatsEnabled: false });

    const res = await patchPrefs(u, { defaultLibraryView: "LIST" });
    expect(res.status).toBe(200);
    expect(preferencesResponseSchema.parse(res.body).data).toEqual({ showPosters: true, defaultLibraryView: "LIST", publicStatsEnabled: false });

    const me = meResponseSchema.parse((await u.agent.get("/api/v1/auth/me")).body);
    expect(me.data.preferences.defaultLibraryView).toBe("LIST");
  });

  it("rejects unknown fields, bad values and empty bodies; needs a session", async () => {
    const u = await registerAgent();
    expect((await patchPrefs(u, { theme: "dark" })).status).toBe(400);
    expect((await patchPrefs(u, { defaultLibraryView: "TABLE" })).status).toBe(400);
    expect((await patchPrefs(u, { showPosters: "yes" })).status).toBe(400);
    expect((await patchPrefs(u, {})).status).toBe(400);
    expect((await request(createApp()).get("/api/v1/users/me/preferences")).status).toBe(401);
  });

  it("does not leak between users", async () => {
    const a = await registerAgent();
    const b = await registerAgent();
    await patchPrefs(a, { showPosters: false });
    const prefsB = preferencesResponseSchema.parse((await b.agent.get("/api/v1/users/me/preferences")).body);
    expect(prefsB.data.showPosters).toBe(true);
  });
});

describe("DELETE /users/me", () => {
  const remove = (u: Registered, body: unknown) =>
    u.agent.delete("/api/v1/users/me").set("Origin", ORIGIN).set("X-CSRF-Token", u.csrfToken).send(body as object);

  it("refuses a wrong password and leaves the account alone", async () => {
    const u = await registerAgent();
    const res = await remove(u, { password: "wrong-password-1" });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe("password");
    expect(await prisma.user.count({ where: { id: u.user.id } })).toBe(1);
  });

  it("needs a CSRF token", async () => {
    const u = await registerAgent();
    const res = await u.agent.delete("/api/v1/users/me").set("Origin", ORIGIN).send({ password: STRONG_PASSWORD });
    expect(res.status).toBe(403);
    expect(await prisma.user.count({ where: { id: u.user.id } })).toBe(1);
  });

  it("deletes the account and everything it owns, clears the cookie, and blocks later login", async () => {
    const u = await registerAgent();
    await prisma.genre.create({ data: { name: "My custom genre", ownerId: u.user.id } });
    await request(createApp()).post("/api/v1/auth/forgot-password").set("Origin", ORIGIN).send({ email: u.account.email });

    const res = await remove(u, { password: STRONG_PASSWORD });
    expect(res.status).toBe(204);
    const cleared = (res.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith(`${COOKIE_NAME}=`));
    expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/);

    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.userSession.count()).toBe(0);
    expect(await prisma.userPreference.count()).toBe(0);
    expect(await prisma.passwordResetToken.count()).toBe(0);
    expect(await prisma.emailVerificationToken.count()).toBe(0);
    expect(await prisma.genre.count({ where: { name: "My custom genre" } })).toBe(0);

    expect((await u.agent.get("/api/v1/auth/me")).status).toBe(401);
    const login = await request(createApp()).post("/api/v1/auth/login").set("Origin", ORIGIN).send({ email: u.account.email, password: STRONG_PASSWORD });
    expect(login.status).toBe(401);
  });

  it("does not touch other users", async () => {
    const a = await registerAgent();
    const b = await registerAgent();
    await remove(a, { password: STRONG_PASSWORD });
    expect(await prisma.user.count({ where: { id: b.user.id } })).toBe(1);
    expect((await b.agent.get("/api/v1/auth/me")).status).toBe(200);
  });
});

