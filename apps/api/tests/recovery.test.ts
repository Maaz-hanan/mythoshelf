import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { acceptedResponseSchema, apiErrorBodySchema, meResponseSchema } from "@mythoshelf/contracts";
import { createApp } from "../src/app";
import { prisma } from "../src/database/prisma";
import { hashToken } from "../src/utils/tokens";
import { ORIGIN, registerAgent, resetUsers } from "./helpers";
import { clearOutbox, latestTokenFor, mailsTo } from "./mailHelpers";

beforeEach(async () => {
  await resetUsers();
  clearOutbox();
});
afterAll(async () => {
  await resetUsers();
  await prisma.$disconnect();
});

const post = (path: string) => request(createApp()).post(`/api/v1/auth/${path}`).set("Origin", ORIGIN);
const code = (body: unknown) => apiErrorBodySchema.parse(body).error.code;

describe("email verification", () => {
  it("registration sends a verification email and stores only the token's hash", async () => {
    const { account, user } = await registerAgent();

    const mails = mailsTo(account.email);
    expect(mails).toHaveLength(1);
    expect(mails[0]?.subject).toMatch(/verify/i);

    const token = latestTokenFor(account.email);
    const row = await prisma.emailVerificationToken.findFirstOrThrow({ where: { userId: user.id } });
    expect(row.tokenHash).toBe(hashToken(token));
    expect(row.tokenHash).not.toBe(token);
    expect(row.email).toBe(account.email);
  });

  it("verifies the email with the link token, once", async () => {
    const { agent, account } = await registerAgent();
    const token = latestTokenFor(account.email);

    expect((await post("verify-email").send({ token })).status).toBe(204);
    const me = meResponseSchema.parse((await agent.get("/api/v1/auth/me")).body);
    expect(me.data.user.emailVerified).toBe(true);

    const again = await post("verify-email").send({ token });
    expect(again.status).toBe(400);
    expect(code(again.body)).toBe("INVALID_TOKEN");
  });

  it("rejects unknown and expired tokens with 400 INVALID_TOKEN", async () => {
    const { account, user } = await registerAgent();
    const unknown = await post("verify-email").send({ token: "not-a-real-token" });
    expect(unknown.status).toBe(400);
    expect(code(unknown.body)).toBe("INVALID_TOKEN");

    const token = latestTokenFor(account.email);
    await prisma.emailVerificationToken.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await post("verify-email").send({ token })).status).toBe(400);
  });

  it("resend sends a new link and the older link stops working", async () => {
    const { agent, csrfToken, account } = await registerAgent();
    const oldToken = latestTokenFor(account.email);

    const res = await agent.post("/api/v1/auth/resend-verification").set("Origin", ORIGIN).set("X-CSRF-Token", csrfToken);
    expect(res.status).toBe(202);
    acceptedResponseSchema.parse(res.body);
    expect(mailsTo(account.email)).toHaveLength(2);

    const newToken = latestTokenFor(account.email);
    expect(newToken).not.toBe(oldToken);
    expect((await post("verify-email").send({ token: oldToken })).status).toBe(400);
    expect((await post("verify-email").send({ token: newToken })).status).toBe(204);
  });

  it("resend sends nothing when the email is already verified, but answers the same", async () => {
    const { agent, csrfToken, account } = await registerAgent();
    await post("verify-email").send({ token: latestTokenFor(account.email) });
    clearOutbox();

    const res = await agent.post("/api/v1/auth/resend-verification").set("Origin", ORIGIN).set("X-CSRF-Token", csrfToken);
    expect(res.status).toBe(202);
    expect(mailsTo(account.email)).toHaveLength(0);
  });

  it("resend needs a session (401) and a CSRF token (403)", async () => {
    expect((await post("resend-verification")).status).toBe(401);
    const { agent } = await registerAgent();
    const noCsrf = await agent.post("/api/v1/auth/resend-verification").set("Origin", ORIGIN);
    expect(noCsrf.status).toBe(403);
  });

  it("rejects a token issued for an address the account no longer has", async () => {
    const { account, user } = await registerAgent();
    const token = latestTokenFor(account.email);
    await prisma.user.update({ where: { id: user.id }, data: { email: `changed-${account.email}` } });
    expect((await post("verify-email").send({ token })).status).toBe(400);
  });
});

describe("forgot and reset password", () => {
  it("answers 202 identically for a known and an unknown email, and only mails the known one", async () => {
    const { account } = await registerAgent();
    clearOutbox();

    const known = await post("forgot-password").send({ email: account.email });
    const unknown = await post("forgot-password").send({ email: "nobody-here@example.test" });

    expect(known.status).toBe(202);
    expect(unknown.status).toBe(202);
    expect(known.body).toEqual(unknown.body);
    expect(mailsTo(account.email)).toHaveLength(1);
    expect(mailsTo("nobody-here@example.test")).toHaveLength(0);
  });

  it("stores only a hash of the reset token", async () => {
    const { account, user } = await registerAgent();
    await post("forgot-password").send({ email: account.email });
    const token = latestTokenFor(account.email);
    const row = await prisma.passwordResetToken.findFirstOrThrow({ where: { userId: user.id } });
    expect(row.tokenHash).toBe(hashToken(token));
    expect(row.expiresAt.getTime() - Date.now()).toBeLessThan(61 * 60 * 1000); // about 1 hour
  });

  it("resets the password, ends every session, and the link works only once", async () => {
    const { agent, account } = await registerAgent();
    await post("forgot-password").send({ email: account.email });
    const token = latestTokenFor(account.email);

    const reset = await post("reset-password").send({ token, newPassword: "Brand-new passphrase 42" });
    expect(reset.status).toBe(204);

    expect((await agent.get("/api/v1/auth/me")).status).toBe(401); // old session revoked
    const oldLogin = await post("login").send({ email: account.email, password: account.password });
    expect(oldLogin.status).toBe(401);
    const newLogin = await post("login").send({ email: account.email, password: "Brand-new passphrase 42" });
    expect(newLogin.status).toBe(200);

    const reuse = await post("reset-password").send({ token, newPassword: "Another passphrase 43" });
    expect(reuse.status).toBe(400);
    expect(code(reuse.body)).toBe("INVALID_TOKEN");
  });

  it("rejects a weak new password without using up the link", async () => {
    const { account } = await registerAgent();
    await post("forgot-password").send({ email: account.email });
    const token = latestTokenFor(account.email);

    const weak = await post("reset-password").send({ token, newPassword: "password123" });
    expect(weak.status).toBe(400);
    expect(code(weak.body)).toBe("VALIDATION_ERROR");
    expect(weak.body.error.details[0].path).toBe("newPassword");

    expect((await post("reset-password").send({ token, newPassword: "Strong passphrase 44" })).status).toBe(204);
  });

  it("rejects an expired link and an unknown link", async () => {
    const { account, user } = await registerAgent();
    await post("forgot-password").send({ email: account.email });
    const token = latestTokenFor(account.email);
    await prisma.passwordResetToken.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });

    expect((await post("reset-password").send({ token, newPassword: "Strong passphrase 44" })).status).toBe(400);
    expect((await post("reset-password").send({ token: "nope", newPassword: "Strong passphrase 44" })).status).toBe(400);
  });

  it("a newer reset request invalidates the older link", async () => {
    const { account } = await registerAgent();
    await post("forgot-password").send({ email: account.email });
    const first = latestTokenFor(account.email);
    await post("forgot-password").send({ email: account.email });
    const second = latestTokenFor(account.email);

    expect((await post("reset-password").send({ token: first, newPassword: "Strong passphrase 44" })).status).toBe(400);
    expect((await post("reset-password").send({ token: second, newPassword: "Strong passphrase 44" })).status).toBe(204);
  });

  it("validates the request bodies", async () => {
    expect((await post("forgot-password").send({ email: "nope" })).status).toBe(400);
    expect((await post("reset-password").send({ token: "x" })).status).toBe(400);
    expect((await post("reset-password").send({ token: "x", newPassword: "short" })).status).toBe(400);
  });
});

