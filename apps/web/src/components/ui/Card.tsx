import type { ComponentPropsWithoutRef } from "react";
import { cn } from "../../lib/cn";

export function Card({ className, ...props }: ComponentPropsWithoutRef<"section">) {
  return (
    <section
      className={cn("rounded-card border border-line bg-surface p-6 shadow-card", className)}
      {...props}
    />
  );
}
