import { Navigate, Outlet, useLocation } from "react-router";
import { Button } from "../../components/ui/Button";
import { PageLoading } from "./PageLoading";
import { useSession } from "./session";

/**
 * Wraps pages that need a login. This is a CONVENIENCE for the user (no flash of a page they can't use);
 * the real protection is the API refusing every request without a valid session.
 */
export function RequireAuth() {
  const session = useSession();
  const location = useLocation();

  if (session.isPending) return <PageLoading label="Checking your session…" />;
  if (session.isError) {
    return (
      <div className="space-y-4 py-16 text-center">
        <p>We couldn&apos;t reach the server to check your session.</p>
        <Button variant="secondary" onClick={() => void session.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (!session.data) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
