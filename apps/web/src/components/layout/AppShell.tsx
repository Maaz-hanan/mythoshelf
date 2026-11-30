import { useQueryClient } from "@tanstack/react-query";
import { Link, NavLink, Outlet, useNavigate } from "react-router";
import { logout } from "../../api/auth";
import { ApiError } from "../../api/client";
import { cn } from "../../lib/cn";
import { VerificationBanner } from "../../features/auth/VerificationBanner";
import { signOutLocally, useSession } from "../../features/auth/session";
import { Button } from "../ui/Button";
import { useToast } from "../ui/toast-context";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "rounded-control px-3 py-1.5 text-sm",
    isActive ? "bg-surface-raised text-ink" : "text-ink-muted hover:text-ink",
  );

/** Page frame shared by every screen: skip link, header with navigation, main landmark. */
export function AppShell() {
  const session = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const user = session.data?.user;

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      // A 401 means the session was already gone, which is what we wanted anyway.
      if (!(error instanceof ApiError && error.status === 401)) {
        toast.show("Couldn't log out. Please try again.", "error");
        return;
      }
    }
    signOutLocally(queryClient);
    void navigate("/login");
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* Lets keyboard / screen-reader users jump past the header. Visible only when focused. */}
      <a
        href="#main"
        className="sr-only rounded-control bg-accent px-3 py-2 text-accent-ink focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
      >
        Skip to content
      </a>

      <header className="border-b border-line">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <Link to="/" className="text-lg font-semibold tracking-tight">
            <span aria-hidden="true">📚 </span>
            MythoShelf
          </Link>

          <nav aria-label="Main" className="ml-auto flex flex-wrap items-center gap-1">
            {user ? (
              <>
                <NavLink to="/" end className={navLinkClass}>
                  Home
                </NavLink>
                <NavLink to="/library" className={navLinkClass}>
                  Library
                </NavLink>
                <NavLink to="/profile" className={navLinkClass}>
                  Profile
                </NavLink>
                <NavLink to="/settings" className={navLinkClass}>
                  Settings
                </NavLink>
                <Button variant="secondary" className="ml-2" onClick={() => void handleLogout()}>
                  Log out
                </Button>
              </>
            ) : (
              session.data === null && (
                <>
                  <NavLink to="/login" className={navLinkClass}>
                    Log in
                  </NavLink>
                  <NavLink to="/register" className={navLinkClass}>
                    Sign up
                  </NavLink>
                </>
              )
            )}
          </nav>
        </div>
      </header>

      {user && !user.emailVerified && <VerificationBanner />}

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
