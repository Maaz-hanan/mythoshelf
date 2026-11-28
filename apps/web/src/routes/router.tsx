import { createBrowserRouter, type RouteObject } from "react-router";
import { AppShell } from "../components/layout/AppShell";
import { HomePage } from "./HomePage";
import { NotFoundPage } from "./NotFoundPage";

/** Only routes that really exist. New stages add their routes here. */
export const routes: RouteObject[] = [
  {
    path: "/",
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];

export const createAppRouter = () => createBrowserRouter(routes);
