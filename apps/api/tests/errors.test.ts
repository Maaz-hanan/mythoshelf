import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { apiErrorBodySchema } from "@mythoshelf/contracts";
import { createApp } from "../src/app";
import { errorHandler } from "../src/middleware/errorHandler";
import { requestContext } from "../src/middleware/requestContext";

describe("error responses", () => {
  it("returns a standard 404 envelope for unknown routes", async () => {
    const res = await request(createApp()).get("/api/v1/does-not-exist");

    expect(res.status).toBe(404);
    const body = apiErrorBodySchema.parse(res.body);
    expect(body.error.code).toBe("NOT_FOUND");
    expect(body.error.requestId).toBe(res.headers["x-request-id"]);
  });

  it("returns 400 VALIDATION_ERROR for malformed JSON", async () => {
    const res = await request(createApp())
      .post("/api/v1/health")
      .set("Content-Type", "application/json")
      .send("{not valid json");

    expect(res.status).toBe(400);
    expect(apiErrorBodySchema.parse(res.body).error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 413 when the body is too large", async () => {
    const res = await request(createApp())
      .post("/api/v1/health")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ filler: "x".repeat(200_000) }));

    expect(res.status).toBe(413);
    expect(apiErrorBodySchema.parse(res.body).error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("hides internal details of unexpected errors", async () => {
    const app = express();
    app.use(requestContext);
    app.get("/boom", () => {
      throw new Error("secret database password is hunter2");
    });
    app.use(errorHandler);

    const res = await request(app).get("/boom");

    expect(res.status).toBe(500);
    expect(apiErrorBodySchema.parse(res.body).error.code).toBe("INTERNAL_ERROR");
    expect(JSON.stringify(res.body)).not.toContain("hunter2");
  });
});
