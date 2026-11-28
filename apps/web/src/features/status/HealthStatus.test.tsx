import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "../../test/render";
import { server } from "../../test/server";
import { HealthStatus } from "./HealthStatus";

const HEALTH_URL = "*/api/v1/health";
const okBody = { data: { status: "ok", db: "up" } };

describe("<HealthStatus />", () => {
  it("shows a checking state first", () => {
    server.use(http.get(HEALTH_URL, () => HttpResponse.json(okBody)));

    renderWithProviders(<HealthStatus />);

    expect(screen.getByText("Checking the API…")).toBeInTheDocument();
  });

  it("shows success when API and database are up", async () => {
    server.use(http.get(HEALTH_URL, () => HttpResponse.json(okBody)));

    renderWithProviders(<HealthStatus />);

    expect(await screen.findByText("API and database are running.")).toBeInTheDocument();
  });

  it("explains when the database is down", async () => {
    server.use(
      http.get(HEALTH_URL, () =>
        HttpResponse.json({ data: { status: "error", db: "down" } }, { status: 503 }),
      ),
    );

    renderWithProviders(<HealthStatus />);

    expect(
      await screen.findByText("The API is running, but it can't reach the database."),
    ).toBeInTheDocument();
  });

  it("shows an error and lets the user try again", async () => {
    const user = userEvent.setup();
    server.use(http.get(HEALTH_URL, () => HttpResponse.error()));

    renderWithProviders(<HealthStatus />);

    expect(await screen.findByText("We couldn't reach the API.")).toBeInTheDocument();

    // The API "comes back"; clicking the button must fetch again and show the new state.
    server.use(http.get(HEALTH_URL, () => HttpResponse.json(okBody)));
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("API and database are running.")).toBeInTheDocument();
  });
});
