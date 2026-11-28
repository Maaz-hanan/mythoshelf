import { healthResponseSchema, type HealthData } from "@mythoshelf/contracts";
import { ApiError, apiRequest } from "./client";

/**
 * GET /api/v1/health.
 * A 503 is a *valid answer* here ("API is up, database is down"), so we return it as data
 * instead of throwing. Anything else that goes wrong still throws an ApiError.
 */
export async function fetchHealth(): Promise<HealthData> {
  try {
    const response = await apiRequest("/health", healthResponseSchema);
    return response.data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 503) {
      const degraded = healthResponseSchema.safeParse(error.body);
      if (degraded.success) return degraded.data.data;
    }
    throw error;
  }
}
