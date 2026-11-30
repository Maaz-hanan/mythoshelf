import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { errorBody, sessionServer } from "../../test/fixtures";
import { card, GENRE_ACTION, libraryServer, listBody, MEDIA_ID } from "../../test/libraryFixtures";
import { renderApp } from "../../test/renderApp";
import { server } from "../../test/server";

describe("library page", () => {
  it("lists titles with type, status, rating and genres, and links to the detail page", async () => {
    libraryServer([
      card(),
      card({
        id: "e1",
        title: "Berserk",
        mediaType: "MANGA",
        status: "IN_PROGRESS",
        personalRating: null,
        genres: [],
      }),
    ]);
    renderApp("/library");

    const link = await screen.findByRole("link", { name: /Spirited Away/ });
    expect(link).toHaveAttribute("href", `/library/${MEDIA_ID}`);
    expect(link).toHaveTextContent("Movie · Completed");
    expect(link).toHaveTextContent("★ 9.5");
    expect(link).toHaveTextContent("Drama");

    const berserk = screen.getByRole("link", { name: /Berserk/ });
    expect(berserk).toHaveTextContent("Manga · Reading"); // type-aware label
    expect(berserk).toHaveTextContent("Not rated");
    expect(screen.getByText("2 titles")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Library" })).toBeInTheDocument();
  });

  it("shows a friendly empty state with a way to add the first title", async () => {
    libraryServer([]);
    renderApp("/library");

    expect(await screen.findByText("Your library is empty.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add your first title" })).toHaveAttribute(
      "href",
      "/library/new",
    );
  });

  it("says nothing matches, and clears filters", async () => {
    const api = libraryServer([]);
    const user = userEvent.setup();
    renderApp(`/library?type=ANIME`);

    expect(await screen.findByText("No titles match these filters.")).toBeInTheDocument();
    expect(api.last().get("type")).toBe("ANIME");
    expect(screen.getByLabelText("Type")).toHaveValue("ANIME"); // the URL preselects the filter

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(api.last().has("type")).toBe(false));
    expect(await screen.findByText("Your library is empty.")).toBeInTheDocument();
  });

  it("shows an error with Retry when loading fails", async () => {
    let fail = true;
    server.use(
      http.get("*/api/v1/media", () =>
        fail
          ? HttpResponse.json(errorBody("INTERNAL", "Boom."), { status: 500 })
          : HttpResponse.json(listBody([card()])),
      ),
      http.get("*/api/v1/genres", () => HttpResponse.json({ data: { genres: [] } })),
      http.get("*/api/v1/tags", () => HttpResponse.json({ data: { tags: [] } })),
    );
    const user = userEvent.setup();
    renderApp("/library");

    expect(await screen.findByText("Couldn't load your library.")).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("link", { name: /Spirited Away/ })).toBeInTheDocument();
  });

  it("sends the chosen filters, sort and search to the server and puts them in the address", async () => {
    const api = libraryServer();
    const user = userEvent.setup();
    const { router } = renderApp("/library");
    await screen.findByRole("link", { name: /Spirited Away/ });
    expect(api.requests[0]?.get("sort")).toBe("recentlyAdded");
    expect(api.requests[0]?.get("page")).toBe("1");

    await user.selectOptions(screen.getByLabelText("Type"), "ANIME");
    await user.selectOptions(screen.getByLabelText("Status"), "COMPLETED");
    await screen.findByRole("option", { name: "Action" });
    await user.selectOptions(screen.getByLabelText("Genre"), GENRE_ACTION);
    await user.selectOptions(screen.getByLabelText("Sort by"), "titleAsc");
    await user.type(screen.getByLabelText("Search"), "spirit{Enter}");

    await waitFor(() => expect(api.last().get("q")).toBe("spirit"));
    const last = api.last();
    expect(last.get("type")).toBe("ANIME");
    expect(last.get("status")).toBe("COMPLETED");
    expect(last.get("genre")).toBe(GENRE_ACTION);
    expect(last.get("sort")).toBe("titleAsc");
    expect(router.state.location.search).toContain("q=spirit");
    expect(router.state.location.search).toContain("type=ANIME");
  });

  it("ignores junk in the address instead of sending it to the server", async () => {
    const api = libraryServer();
    renderApp("/library?type=NOPE&page=-3&genre=not-a-uuid&sort=hax");
    await screen.findByRole("link", { name: /Spirited Away/ });

    const params = api.requests[0]!;
    expect(params.has("type")).toBe(false);
    expect(params.has("genre")).toBe(false);
    expect(params.get("page")).toBe("1");
    expect(params.get("sort")).toBe("recentlyAdded");
  });

  it("pages forward and back, and a filter change returns to page 1", async () => {
    const api = libraryServer([card()], { page: 2, totalPages: 3, total: 45 });
    const user = userEvent.setup();
    const { router } = renderApp("/library?page=2");

    expect(await screen.findByText("Page 2 of 3")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(api.last().get("page")).toBe("3"));
    expect(router.state.location.search).toBe("?page=3");

    // Page 2 is already cached, so going back may not hit the server: check the address instead.
    await user.click(screen.getByRole("button", { name: "Previous" }));
    await waitFor(() => expect(router.state.location.search).toBe("?page=2"));

    await user.selectOptions(screen.getByLabelText("Type"), "MOVIE");
    await waitFor(() => expect(router.state.location.search).toBe("?type=MOVIE"));
    await waitFor(() => expect(api.last().get("page")).toBe("1"));
  });

  it("switches to the list view, saves the choice, and puts it back if saving fails", async () => {
    libraryServer();
    let body: unknown;
    let ok = true;
    server.use(
      http.patch("*/api/v1/users/me/preferences", async ({ request }) => {
        body = await request.json();
        return ok
          ? HttpResponse.json({
              data: { showPosters: true, defaultLibraryView: "LIST", publicStatsEnabled: false },
            })
          : HttpResponse.json(errorBody("INTERNAL", "Boom."), { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderApp("/library");
    await screen.findByRole("link", { name: /Spirited Away/ });
    expect(screen.getByRole("button", { name: "Grid" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "List" }));
    // The cache notifies React a moment later, so wait for the screen to catch up.
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "List" })).toHaveAttribute("aria-pressed", "true"),
    );
    await waitFor(() => expect(body).toEqual({ defaultLibraryView: "LIST" }));

    ok = false;
    await user.click(screen.getByRole("button", { name: "Grid" }));
    expect(
      await screen.findByText("Couldn't save your view choice. Please try again."),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "List" })).toHaveAttribute("aria-pressed", "true"),
    );
  });

  it("only shows the library to logged-in users", async () => {
    renderApp("/library", sessionServer("out"));
    expect(await screen.findByRole("heading", { level: 1, name: "Log in" })).toBeInTheDocument();
  });
});
