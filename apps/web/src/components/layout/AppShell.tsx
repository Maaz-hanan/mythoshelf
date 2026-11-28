import { Link, Outlet } from "react-router";

/** Page frame shared by every screen: skip link, header, main landmark. */
export function AppShell() {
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
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center px-4 sm:px-6">
          <Link to="/" className="text-lg font-semibold tracking-tight">
            <span aria-hidden="true">📚 </span>
            MythoShelf
          </Link>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
