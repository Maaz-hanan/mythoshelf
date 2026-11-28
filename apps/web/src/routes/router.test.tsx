import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "../test/render";
import { server } from "../test/server";
import { routes } from "./router";

function renderAt(path: string) {
  server.use(
    http.get("*/api/v1/health", () => HttpResponse.json({ data: { status: "ok", db: "up" } })),
  );
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return renderWithProviders(<RouterProvider router={router} />);
}

describe("routes", () => {
  it("renders the home page at /", async () => {
    renderAt("/");

    expect(screen.getByRole("heading", { level: 1, name: "MythoShelf" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(await screen.findByText("API and database are running.")).toBeInTheDocument();
  });

  it("offers a skip link for keyboard users", () => {
    renderAt("/");

    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main");
  });

  it("renders a not-found page for unknown addresses", () => {
    renderAt("/definitely-not-a-page");

    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
  });
});
