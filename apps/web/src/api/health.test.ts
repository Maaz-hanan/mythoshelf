import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "../test/server";
import { ApiError } from "./client";
import { fetchHealth } from "./health";

const HEALTH_URL = "*/api/v1/health";

describe("fetchHealth", () => {
  it("returns the status when everything is up", async () => {
    server.use(http.get(HEALTH_URL, () => HttpResponse.json({ data: { status: "ok", db: "up" } })));

    await expect(fetchHealth()).resolves.toEqual({ status: "ok", db: "up" });
  });

  it("treats a 503 from the API as data: database down", async () => {
    server.use(
      http.get(HEALTH_URL, () =>
        HttpResponse.json({ data: { status: "error", db: "down" } }, { status: 503 }),
      ),
    );

    await expect(fetchHealth()).resolves.toEqual({ status: "error", db: "down" });
  });

  it("still throws for other failures", async () => {
    server.use(http.get(HEALTH_URL, () => HttpResponse.text("boom", { status: 500 })));

    await expect(fetchHealth()).rejects.toBeInstanceOf(ApiError);
  });
});
