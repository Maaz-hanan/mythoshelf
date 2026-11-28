import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { cn } from "../../lib/cn";
import { useHealthQuery } from "./queries";

type View = { tone: "ok" | "warn" | "bad" | "idle"; message: string };

/** Live check of the real API and database. No mock data: if the backend is down, this says so. */
export function HealthStatus() {
  const { data, isPending, isError, refetch, isFetching } = useHealthQuery();

  let view: View;
  if (isPending) {
    view = { tone: "idle", message: "Checking the API…" };
  } else if (isError) {
    view = { tone: "bad", message: "We couldn't reach the API." };
  } else if (data.status === "ok") {
    view = { tone: "ok", message: "API and database are running." };
  } else {
    view = { tone: "warn", message: "The API is running, but it can't reach the database." };
  }

  return (
    <Card aria-labelledby="status-heading">
      <h2 id="status-heading" className="text-sm font-medium uppercase tracking-wide text-ink-muted">
        System status
      </h2>

      {/* role="status" makes screen readers announce changes politely. */}
      <div role="status" className="mt-3 flex items-center gap-3">
        {/* The dot is decoration; the sentence carries the meaning (never rely on color alone). */}
        <span
          aria-hidden="true"
          className={cn(
            "size-2.5 shrink-0 rounded-full",
            view.tone === "ok" && "bg-ok",
            view.tone === "warn" && "bg-warn",
            view.tone === "bad" && "bg-bad",
            view.tone === "idle" && "animate-pulse bg-ink-muted",
          )}
        />
        <p>{view.message}</p>
      </div>

      {isError && (
        <div className="mt-4 space-y-3">
          {import.meta.env.DEV && (
            <p className="text-sm text-ink-muted">
              Is the API running? Start it with <code>npm run dev:api</code> and make sure Docker is
              up.
            </p>
          )}
          <Button variant="secondary" onClick={() => void refetch()} disabled={isFetching}>
            Try again
          </Button>
        </div>
      )}
    </Card>
  );
}
