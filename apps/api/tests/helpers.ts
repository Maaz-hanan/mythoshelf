import request from "supertest";
import { createApp } from "../src/app";
import { env } from "../src/config/env";
import { prisma } from "../src/database/prisma";
import { seedGenres } from "../src/database/seedGenres";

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
  if (res.status !== 201)
    throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return {
    app,
    agent,
    account,
    csrfToken: res.body.data.csrfToken as string,
    user: res.body.data.user,
  };
}

/** Pulls the raw cookie token out of a Set-Cookie header list. */
export function sessionTokenFrom(setCookie: string[] | undefined): string | undefined {
  const line = setCookie?.find((c) => c.startsWith(`${COOKIE_NAME}=`));
  return line?.split(";")[0]?.slice(COOKIE_NAME.length + 1);
}

// ───────── Stage 2: library helpers ─────────

/** Makes sure the predefined genres exist (other test files may have deleted them). Safe to call repeatedly. */
export async function ensureGenres() {
  await seedGenres(prisma);
}

type Session = Awaited<ReturnType<typeof registerAgent>>;

/** A logged-in browser-like client: every call carries the cookie, the Origin and the CSRF token. */
export function asUser(session: Session) {
  const url = (path: string) => `/api/v1${path}`;
  return {
    get: (path: string) => session.agent.get(url(path)),
    post: (path: string, body?: object) =>
      session.agent
        .post(url(path))
        .set("Origin", ORIGIN)
        .set("X-CSRF-Token", session.csrfToken)
        .send(body),
    patch: (path: string, body?: object) =>
      session.agent
        .patch(url(path))
        .set("Origin", ORIGIN)
        .set("X-CSRF-Token", session.csrfToken)
        .send(body),
    del: (path: string) =>
      session.agent.delete(url(path)).set("Origin", ORIGIN).set("X-CSRF-Token", session.csrfToken),
  };
}

/** Creates a title through the real API and returns the detail object. */
export async function createTitle(session: Session, body: Record<string, unknown>) {
  const res = await asUser(session).post("/media", {
    title: "Untitled",
    mediaType: "MOVIE",
    ...body,
  });
  if (res.status !== 201)
    throw new Error(`create failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data.media as {
    id: string;
    title: string;
    genres: Array<{ id: string; name: string }>;
    tags: Array<{ id: string; name: string }>;
    updatedAt: string;
  };
}

/** Id of a predefined genre by name (e.g. "Action"). */
export async function genreId(name: string): Promise<string> {
  const row = await prisma.genre.findFirstOrThrow({
    where: { ownerId: null, name },
    select: { id: true },
  });
  return row.id;
}

export const pause = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
