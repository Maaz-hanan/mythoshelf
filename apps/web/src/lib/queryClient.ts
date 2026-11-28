import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "../api/client";

/** Retry flaky failures (network, 5xx) a couple of times, but never retry 4xx: those won't fix themselves. */
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
  return failureCount < 2;
}

export function createQueryClient(options: { retry?: boolean } = {}) {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: true,
        retry: options.retry === false ? false : shouldRetry,
      },
    },
  });
}

/** The one client used by the running app. Tests create their own with createQueryClient(). */
export const queryClient = createQueryClient();
