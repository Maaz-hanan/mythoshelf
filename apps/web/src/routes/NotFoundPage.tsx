import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-ink-muted">That address doesn&apos;t lead anywhere in MythoShelf.</p>
      <Link to="/" className="text-accent underline underline-offset-4 hover:text-accent-strong">
        Back to home
      </Link>
    </div>
  );
}
