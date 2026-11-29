import type { ReactNode } from "react";
import { Card } from "../../components/ui/Card";

/** Centered card used by every logged-out screen. */
export function AuthLayout({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md">
      <Card className="space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {intro && <p className="text-sm text-ink-muted">{intro}</p>}
        </div>
        {children}
      </Card>
    </div>
  );
}
