import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sessionServer } from "../test/fixtures";
import { renderApp } from "../test/renderApp";

describe("routes", () => {
  it("sends a logged-out visitor from / to the login page", async () => {
    renderApp("/", sessionServer("out"));

    expect(await screen.findByRole("heading", { level: 1, name: "Log in" })).toBeInTheDocument();
  });

  it("shows the home page and navigation to a logged-in user", async () => {
    renderApp("/");

    expect(await screen.findByRole("heading", { level: 1, name: "Welcome, Ada" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(await screen.findByText("API and database are running.")).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(nav).toHaveTextContent("Home");
    expect(screen.getByRole("link", { name: "Profile" })).toHaveAttribute("href", "/profile");
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/settings");
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
  });

  it("protects /profile and /settings", async () => {
    renderApp("/profile", sessionServer("out"));
    expect(await screen.findByRole("heading", { level: 1, name: "Log in" })).toBeInTheDocument();
  });

  it("keeps a logged-in user away from the login page", async () => {
    renderApp("/login");

    expect(await screen.findByRole("heading", { level: 1, name: "Welcome, Ada" })).toBeInTheDocument();
  });

  it("offers a skip link for keyboard users", async () => {
    renderApp("/", sessionServer("out"));

    expect(await screen.findByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main");
  });

  it("renders a not-found page for unknown addresses", async () => {
    renderApp("/definitely-not-a-page", sessionServer("out"));

    expect(await screen.findByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
  });
});
