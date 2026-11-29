import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { ToastProvider } from "../components/ui/ToastProvider";
import { installAuthWiring } from "../features/auth/session";
import { createQueryClient } from "../lib/queryClient";

/** Renders with a fresh, non-retrying query cache and the same providers the real app has. */
export function renderWithProviders(ui: ReactElement) {
  const client = createQueryClient({ retry: false });
  installAuthWiring(client); // a 401 clears this test's session, like in the real app
  const utils = render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
  return { client, ...utils };
}
