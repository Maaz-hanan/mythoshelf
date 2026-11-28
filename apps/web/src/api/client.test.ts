import { healthResponseSchema } from "@mythoshelf/contracts";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "../test/server";
import { ApiError, apiRequest } from "./client";

const HEALTH_URL = "*/api/v1/health";

async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error("Expected the request to fail, but it succeeded.");
    },
    (error: unknown) => error,
  );
}

describe("apiRequest", () => {
  it("returns validated data on success", async () => {
    server.use(http.get(HEALTH_URL, () => HttpResponse.json({ data: { status: "ok", db: "up" } })));

    const result = await apiRequest("/health", healthResponseSchema);

    expect(result.data).toEqual({ status: "ok", db: "up" });
  });

  it("turns the server's error envelope into an ApiError", async () => {
    server.use(
      http.get(HEALTH_URL, () =>
        HttpResponse.json(
          { error: { code: "NOT_FOUND", message: "Nope.", requestId: "req-1" } },
          { status: 404 },
        ),
      ),
    );

    const error = await failureOf(apiRequest("/health", healthResponseSchema));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, code: "NOT_FOUND", message: "Nope.", requestId: "req-1" });
  });

  it("reports UNKNOWN_ERROR when an error response is not our envelope", async () => {
    server.use(http.get(HEALTH_URL, () => HttpResponse.text("Bad gateway", { status: 502 })));

    const error = await failureOf(apiRequest("/health", healthResponseSchema));

    expect(error).toMatchObject({ status: 502, code: "UNKNOWN_ERROR" });
  });

  it("reports NETWORK_ERROR when there is no response at all", async () => {
    server.use(http.get(HEALTH_URL, () => HttpResponse.error()));

    const error = await failureOf(apiRequest("/health", healthResponseSchema));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });

  it("rejects a success response that does not match the contract", async () => {
    server.use(http.get(HEALTH_URL, () => HttpResponse.json({ data: { status: "weird" } })));

    const error = await failureOf(apiRequest("/health", healthResponseSchema));

    expect(error).toMatchObject({ code: "UNKNOWN_ERROR" });
  });
});
