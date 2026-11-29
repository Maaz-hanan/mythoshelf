import request from "supertest";
import { createApp } from "../src/app";
import { env } from "../src/config/env";
import { prisma } from "../src/database/prisma";

/** An allowed browser origin. State-changing requests without it are refused (CSRF layer 1). */
export const ORIGIN = env.webOrigins[0] ?? "http://localhost:5173";
export const COOKIE_NAME = "mythoshelf_sid";
export const STRONG_PASSWORD = "Tr1cky-passphrase-77";

let counter = 0;

/** A new, unique, valid account payload (unique so tests never collide). */
export function newAccount(overrides: Record<string, unknown> = {}) {
  counter += 1;
  const id = `${Date.now().toString(36)}${counter}`;
  return {
    email: `tester-${id}@example.test`,
    username: `u_${id}`,
    password: STRONG_PASSWORD,
    displayName: "Test User",
    ...overrides,
  };
}

/** Deletes every user; sessions, preferences and tokens go with them (ON DELETE CASCADE). */
export async function resetUsers() {
  await prisma.user.deleteMany();
}

/** Registers through the real HTTP API. The returned agent keeps the session cookie like a browser. */
export async function registerAgent(account = newAccount()) {
  const app = createApp();
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/auth/register").set("Origin", ORIGIN).send(account);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { app, agent, account, csrfToken: res.body.data.csrfToken as string, user: res.body.data.user };
}

/** Pulls the raw cookie token out of a Set-Cookie header list. */
export function sessionTokenFrom(setCookie: string[] | undefined): string | undefined {
  const line = setCookie?.find((c) => c.startsWith(`${COOKIE_NAME}=`));
  return line?.split(";")[0]?.slice(COOKIE_NAME.length + 1);
}
