import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { createQueryClient } from "../lib/queryClient";

/** Renders a component with a fresh, non-retrying query cache so tests never leak into each other. */
export function renderWithProviders(ui: ReactElement) {
  const client = createQueryClient({ retry: false });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}
