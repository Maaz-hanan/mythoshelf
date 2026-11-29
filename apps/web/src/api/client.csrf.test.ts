import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { server } from "../test/server";
import { apiRequest, noContentSchema, setCsrfToken, setUnauthenticatedHandler } from "./client";

describe("apiRequest: CSRF header", () => {
  it("sends X-CSRF-Token on state-changing requests once a token is known", async () => {
    let seen: string | null = "unset";
    server.use(
      http.post("*/api/v1/things", ({ request }) => {
        seen = request.headers.get("x-csrf-token");
        return new HttpResponse(null, { status: 204 });
      }),
    );
    setCsrfToken("token-123");

    await apiRequest("/things", noContentSchema, { method: "POST", body: {} });

    expect(seen).toBe("token-123");
  });

  it("does not send it on GET, nor when no token is known", async () => {
    const seen: Array<string | null> = [];
    server.use(
      http.get("*/api/v1/things", ({ request }) => {
        seen.push(request.headers.get("x-csrf-token"));
        return HttpResponse.json(null);
      }),
      http.post("*/api/v1/things", ({ request }) => {
        seen.push(request.headers.get("x-csrf-token"));
        return new HttpResponse(null, { status: 204 });
      }),
    );

    setCsrfToken("token-123");
    await apiRequest("/things", z.null());
    setCsrfToken(null);
    await apiRequest("/things", noContentSchema, { method: "POST", body: {} });

    expect(seen).toEqual([null, null]);
  });
});

describe("apiRequest: unauthenticated handler", () => {
  const unauthorized = () =>
    HttpResponse.json({ error: { code: "UNAUTHENTICATED", message: "Please log in.", requestId: "r" } }, { status: 401 });

  it("is called on a 401", async () => {
    const handler = vi.fn();
    setUnauthenticatedHandler(handler);
    server.use(http.get("*/api/v1/things", unauthorized));

    await expect(apiRequest("/things", noContentSchema)).rejects.toMatchObject({ status: 401 });

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("is skipped when the caller expects a 401", async () => {
    const handler = vi.fn();
    setUnauthenticatedHandler(handler);
    server.use(http.get("*/api/v1/things", unauthorized));

    await expect(apiRequest("/things", noContentSchema, { handleUnauthenticated: false })).rejects.toMatchObject({
      status: 401,
    });

    expect(handler).not.toHaveBeenCalled();
  });
});

describe("apiRequest: 204 No Content", () => {
  it("accepts an empty body with noContentSchema", async () => {
    server.use(http.delete("*/api/v1/things", () => new HttpResponse(null, { status: 204 })));

    await expect(apiRequest("/things", noContentSchema, { method: "DELETE" })).resolves.toBeUndefined();
  });
});
