import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { healthResponseSchema } from "@mythoshelf/contracts";
import { createApp } from "../src/app";
import { prisma } from "../src/database/prisma";

afterAll(async () => {
  await prisma.$disconnect();
});

describe("GET /api/v1/health", () => {
  it("reports ok when the database is reachable", async () => {
    const res = await request(createApp()).get("/api/v1/health");

    expect(res.status).toBe(200);
    const body = healthResponseSchema.parse(res.body);
    expect(body.data).toEqual({ status: "ok", db: "up" });
  });

  it("returns a request id header", async () => {
    const res = await request(createApp()).get("/api/v1/health");
    expect(res.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("sends secure headers and hides the framework", async () => {
    const res = await request(createApp()).get("/api/v1/health");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });
});
