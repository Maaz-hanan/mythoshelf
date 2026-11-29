import { useQuery, type QueryClient } from "@tanstack/react-query";
import { fetchSession } from "../../api/auth";
import { setCsrfToken, setUnauthenticatedHandler } from "../../api/client";

export const sessionKeys = {
  me: ["session", "me"] as const,
};

/** `data` is the account when logged in, null when logged out, and undefined while we are still asking. */
export function useSession() {
  return useQuery({
    queryKey: sessionKeys.me,
    queryFn: fetchSession,
    retry: false,
    staleTime: 60_000, // refetched on window focus after this, so an expired session is noticed
  });
}

/** After login/register: re-ask the server who we are, so the whole app sees the same full account data. */
export async function completeSignIn(queryClient: QueryClient) {
  await queryClient.fetchQuery({ queryKey: sessionKeys.me, queryFn: fetchSession, staleTime: 0 });
}

/**
 * Forget everything about the current user. Other cached data (library, stats...) is removed too, so a
 * second person using the same browser can never see the first person's data.
 */
export function signOutLocally(queryClient: QueryClient) {
  setCsrfToken(null);
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionKeys.me[0] });
  queryClient.setQueryData(sessionKeys.me, null);
}

/** Any API call that gets a 401 (outside the login screens) means the session ended: act logged out. */
export function installAuthWiring(queryClient: QueryClient) {
  setUnauthenticatedHandler(() => signOutLocally(queryClient));
}
