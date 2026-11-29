import { Navigate, Outlet, useLocation } from "react-router";
import { PageLoading } from "./PageLoading";
import { safeRedirectTarget } from "./formErrors";
import { useSession } from "./session";

/** Login/register pages make no sense when already logged in: send the user on (back to where they were headed). */
export function GuestOnly() {
  const session = useSession();
  const location = useLocation();

  if (session.isPending) return <PageLoading />;
  if (session.data) {
    return <Navigate to={safeRedirectTarget((location.state as { from?: unknown } | null)?.from)} replace />;
  }
  return <Outlet />;
}
