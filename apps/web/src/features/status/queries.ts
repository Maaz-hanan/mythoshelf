import { useQuery } from "@tanstack/react-query";
import { fetchHealth } from "../../api/health";

/** Query keys in one place so cache invalidation never relies on typos. */
export const healthKeys = {
  status: () => ["health", "status"] as const,
};

export function useHealthQuery() {
  return useQuery({
    queryKey: healthKeys.status(),
    queryFn: fetchHealth,
    retry: false, // a status check should answer immediately, not retry in the background
  });
}
