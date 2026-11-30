import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { errorBody, noContent } from "../../test/fixtures";
import { detail, libraryServer, MEDIA_ID } from "../../test/libraryFixtures";
import { renderApp } from "../../test/renderApp";
import { server } from "../../test/server";

describe("title detail page", () => {
  it("shows the saved details and a safe source link that opens safely", async () => {
    libraryServer();
    server.use(
      http.get(`*/api/v1/media/${MEDIA_ID}`, () =>
        HttpResponse.json({
          data: {
            media: detail({
              sourceUrl: "https://example.com/watch",
              personalNotes: "Rewatch in winter.",
              tags: [{ id: "t1", name: "comfort" }],
            }),
          },
        }),
      ),
    );
    renderApp(`/library/${MEDIA_ID}`);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Spirited Away" }),
    ).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "https://example.com/watch" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText("Rewatch in winter.")).toBeInTheDocument();
    expect(screen.getByText("comfort")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      `/library/${MEDIA_ID}/edit`,
    );
  });

  it("never makes an unsafe source clickable", async () => {
    libraryServer();
    server.use(
      http.get(`*/api/v1/media/${MEDIA_ID}`, () =>
        HttpResponse.json({ data: { media: detail({ sourceUrl: "javascript:alert(1)" }) } }),
      ),
    );
    renderApp(`/library/${MEDIA_ID}`);

    expect(await screen.findByText("javascript:alert(1)")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "javascript:alert(1)" })).not.toBeInTheDocument();
  });

  it("asks before deleting, then deletes and returns to the library", async () => {
    const api = libraryServer();
    let deleted = false;
    server.use(
      http.get(`*/api/v1/media/${MEDIA_ID}`, () =>
        HttpResponse.json({ data: { media: detail() } }),
      ),
      http.delete(`*/api/v1/media/${MEDIA_ID}`, ({ request }) => {
        deleted = request.headers.get("x-csrf-token") === "csrf-test-token";
        return noContent();
      }),
    );
    const user = userEvent.setup();
    renderApp(`/library/${MEDIA_ID}`);

    await user.click(await screen.findByRole("button", { name: "Delete" }));
    expect(deleted).toBe(false); // the first click only asks
    await user.click(screen.getByRole("button", { name: "Keep it" }));
    expect(deleted).toBe(false);

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Yes, delete" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Your library" }),
    ).toBeInTheDocument();
    expect(deleted).toBe(true);
    expect(screen.getByText(/Deleted “Spirited Away”/)).toBeInTheDocument();
    await waitFor(() => expect(api.requests.length).toBeGreaterThan(0));
  });

  it("keeps the title and says so when deleting fails", async () => {
    libraryServer();
    server.use(
      http.get(`*/api/v1/media/${MEDIA_ID}`, () =>
        HttpResponse.json({ data: { media: detail() } }),
      ),
      http.delete(`*/api/v1/media/${MEDIA_ID}`, () =>
        HttpResponse.json(errorBody("INTERNAL", "Boom."), { status: 500 }),
      ),
    );
    const user = userEvent.setup();
    renderApp(`/library/${MEDIA_ID}`);

    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Yes, delete" }));

    expect(
      await screen.findByText("Couldn't delete this title. Please try again."),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Spirited Away" })).toBeInTheDocument();
  });

  it("shows a not-found message for a title that is not yours", async () => {
    libraryServer();
    server.use(
      http.get(`*/api/v1/media/${MEDIA_ID}`, () =>
        HttpResponse.json(errorBody("NOT_FOUND", "Not found."), { status: 404 }),
      ),
    );
    renderApp(`/library/${MEDIA_ID}`);

    expect(
      await screen.findByText("That title doesn't exist in your library."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to your library" })).toHaveAttribute(
      "href",
      "/library",
    );
  });
});
