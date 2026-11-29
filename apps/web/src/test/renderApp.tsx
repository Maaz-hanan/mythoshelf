import { createMemoryRouter, RouterProvider } from "react-router";
import { routes } from "../routes/router";
import { sessionServer } from "./fixtures";
import { renderWithProviders } from "./render";

/** Renders the whole app (real routes, guards, shell) at a path. Default: a logged-in user. */
export function renderApp(path: string, state = sessionServer("in")) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const utils = renderWithProviders(<RouterProvider router={router} />);
  return { router, state, ...utils };
}
