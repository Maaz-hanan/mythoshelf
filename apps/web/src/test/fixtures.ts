import { http, HttpResponse } from "msw";
import { server } from "./server";

export const testUser = {
  id: "11111111-1111-1111-1111-111111111111",
  username: "ada_l",
  email: "ada@example.test",
  emailVerified: true,
  displayName: "Ada",
  bio: null,
  avatarUrl: null,
  profileVisibility: "PRIVATE" as const,
  createdAt: "2026-11-28T00:00:00.000Z",
};

export const testPreferences = { showPosters: true, defaultLibraryView: "GRID" as const, publicStatsEnabled: false };

export const CSRF = "csrf-test-token";

export const meBody = (user = testUser) => ({
  data: { user, preferences: testPreferences, csrfToken: CSRF },
});

export function errorBody(code: string, message: string, details?: Array<{ path: string; message: string }>) {
  return { error: { code, message, requestId: "req-test", ...(details ? { details } : {}) } };
}

/** A fake "who is logged in" server. Flip `state.loggedIn` in a handler to simulate logging in or out. */
export function sessionServer(initial: "in" | "out", user = testUser) {
  const state = { loggedIn: initial === "in", user };
  server.use(
    http.get("*/api/v1/auth/me", () =>
      state.loggedIn
        ? HttpResponse.json(meBody(state.user))
        : HttpResponse.json(errorBody("UNAUTHENTICATED", "Please log in."), { status: 401 }),
    ),
    http.get("*/api/v1/health", () => HttpResponse.json({ data: { status: "ok", db: "up" } })),
  );
  return state;
}

export const noContent = () => new HttpResponse(null, { status: 204 });
