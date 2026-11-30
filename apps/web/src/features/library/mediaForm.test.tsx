import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { errorBody } from "../../test/fixtures";
import {
  detail,
  GENRE_DRAMA,
  genreList,
  libraryServer,
  MEDIA_ID,
  TAG_COMFORT,
} from "../../test/libraryFixtures";
import { renderApp } from "../../test/renderApp";
import { server } from "../../test/server";

describe("add title form", () => {
  it("creates a title with the right request body, then opens its page", async () => {
    libraryServer();
    let body: unknown;
    server.use(
      http.post("*/api/v1/media", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ data: { media: detail({ title: "Akira" }) } }, { status: 201 });
      }),
      http.get(`*/api/v1/media/${MEDIA_ID}`, () =>
        HttpResponse.json({ data: { media: detail({ title: "Akira" }) } }),
      ),
    );
    const user = userEvent.setup();
    renderApp("/library/new");

    await user.type(await screen.findByLabelText("Title"), "  Akira ");
    await user.selectOptions(screen.getByLabelText("Type"), "ANIME");
    await user.selectOptions(screen.getByLabelText("Status"), "COMPLETED");
    await user.type(screen.getByLabelText("Your rating"), "8.5");
    await user.type(screen.getByLabelText("Release year"), "1988");
    await user.click(await screen.findByRole("checkbox", { name: "Drama" }));
    await user.type(screen.getByLabelText("Tags"), "classic{Enter}");
    await user.click(screen.getByRole("button", { name: "Add to library" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Akira" })).toBeInTheDocument();
    expect(body).toEqual({
      title: "Akira",
      mediaType: "ANIME",
      customTypeLabel: null,
      status: "COMPLETED",
      personalRating: 8.5,
      releaseYear: 1988,
      description: null,
      sourceUrl: null,
      personalNotes: null,
      genreIds: [GENRE_DRAMA],
      tagNames: ["classic"],
    });
  });

  it("checks the form before sending anything", async () => {
    libraryServer();
    let called = false;
    server.use(
      http.post("*/api/v1/media", () => {
        called = true;
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderApp("/library/new");

    await user.type(await screen.findByLabelText("Your rating"), "11");
    await user.type(screen.getByLabelText("Source link"), "javascript:alert(1)");
    await user.click(screen.getByRole("button", { name: "Add to library" }));

    expect(await screen.findByText(/Use a number from 0 to 10/)).toBeInTheDocument();
    expect(screen.getByText(/starting with https/)).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveAccessibleDescription(/./);
    expect(called).toBe(false);
  });

  it("shows a server error next to the field it belongs to", async () => {
    libraryServer();
    server.use(
      http.post("*/api/v1/media", () =>
        HttpResponse.json(
          errorBody("VALIDATION_ERROR", "Invalid data.", [
            { path: "title", message: "Title is not allowed." },
          ]),
          { status: 400 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderApp("/library/new");

    await user.type(await screen.findByLabelText("Title"), "Akira");
    await user.click(screen.getByRole("button", { name: "Add to library" }));

    expect(await screen.findByText("Title is not allowed.")).toBeInTheDocument();
  });

  it("asks for a custom type name only for Other, and sends it only then", async () => {
    libraryServer();
    const bodies: Array<Record<string, unknown>> = [];
    server.use(
      http.post("*/api/v1/media", async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ data: { media: detail() } }, { status: 201 });
      }),
      http.get(`*/api/v1/media/${MEDIA_ID}`, () =>
        HttpResponse.json({ data: { media: detail() } }),
      ),
    );
    const user = userEvent.setup();
    renderApp("/library/new");

    await user.type(await screen.findByLabelText("Title"), "Catan");
    expect(screen.queryByLabelText("Name of this type")).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Type"), "OTHER");
    await user.type(screen.getByLabelText("Name of this type"), "Board game");
    // Switching away hides the field, and the stale text must not be sent.
    await user.selectOptions(screen.getByLabelText("Type"), "MOVIE");
    expect(screen.queryByLabelText("Name of this type")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add to library" }));

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ mediaType: "MOVIE", customTypeLabel: null });
  });

  it("labels 'In progress' as Watching or Reading depending on the type", async () => {
    libraryServer();
    const user = userEvent.setup();
    renderApp("/library/new");
    const status = await screen.findByLabelText("Status");

    expect(within(status).getByRole("option", { name: "Watching" })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Type"), "MANHWA");
    expect(within(status).getByRole("option", { name: "Reading" })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Type"), "OTHER");
    expect(within(status).getByRole("option", { name: "In progress" })).toBeInTheDocument();
  });

  it("creates a custom genre on the spot and selects it, without submitting the title form", async () => {
    libraryServer();
    let posted: unknown;
    let titleSubmitted = false;
    server.use(
      http.post("*/api/v1/genres", async ({ request }) => {
        posted = await request.json();
        return HttpResponse.json(
          {
            data: {
              genre: { id: "99999999-9999-4999-8999-999999999999", name: "Cozy", isCustom: true },
            },
          },
          { status: 201 },
        );
      }),
      http.post("*/api/v1/media", () => {
        titleSubmitted = true;
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderApp("/library/new");

    await screen.findByRole("checkbox", { name: "Drama" });
    server.use(
      http.get("*/api/v1/genres", () =>
        HttpResponse.json({
          data: {
            genres: [
              ...genreList,
              { id: "99999999-9999-4999-8999-999999999999", name: "Cozy", isCustom: true },
            ],
          },
        }),
      ),
    );
    await user.type(screen.getByLabelText("New genre name"), "Cozy{Enter}");

    expect(await screen.findByRole("checkbox", { name: /Cozy/ })).toBeChecked();
    expect(posted).toEqual({ name: "Cozy" });
    expect(titleSubmitted).toBe(false);
  });

  it("tags: dedupes ignoring case, removes, and Enter does not submit", async () => {
    libraryServer();
    let submitted = false;
    server.use(
      http.post("*/api/v1/media", () => {
        submitted = true;
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderApp("/library/new");

    const input = await screen.findByLabelText("Tags");
    await user.type(input, "Cozy{Enter}");
    await user.type(input, "cozy{Enter}");
    await user.type(input, "slow burn,");
    const chosen = screen.getByRole("list", { name: "Chosen tags" });
    expect(within(chosen).getAllByRole("listitem")).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "Remove tag Cozy" }));
    expect(
      within(screen.getByRole("list", { name: "Chosen tags" })).getAllByRole("listitem"),
    ).toHaveLength(1);
    expect(submitted).toBe(false);
  });
});

describe("edit title form", () => {
  it("fills the form from the saved title and saves with PATCH", async () => {
    libraryServer();
    let body: unknown;
    const saved = detail({ title: "Spirited Away", tags: [{ id: TAG_COMFORT, name: "comfort" }] });
    server.use(
      http.get(`*/api/v1/media/${MEDIA_ID}`, () => HttpResponse.json({ data: { media: saved } })),
      http.patch(`*/api/v1/media/${MEDIA_ID}`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ data: { media: { ...saved, status: "DROPPED" } } });
      }),
    );
    const user = userEvent.setup();
    renderApp(`/library/${MEDIA_ID}/edit`);

    expect(await screen.findByLabelText("Title")).toHaveValue("Spirited Away");
    expect(screen.getByLabelText("Your rating")).toHaveValue("9.5");
    expect(await screen.findByRole("checkbox", { name: "Drama" })).toBeChecked();
    expect(screen.getByRole("list", { name: "Chosen tags" })).toHaveTextContent("comfort");

    await user.selectOptions(screen.getByLabelText("Status"), "DROPPED");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(body).toMatchObject({
        title: "Spirited Away",
        status: "DROPPED",
        personalRating: 9.5,
      }),
    );
    expect(await screen.findByText(/Saved “Spirited Away”/)).toBeInTheDocument();
  });

  it("says so when the title does not exist", async () => {
    libraryServer();
    server.use(
      http.get(`*/api/v1/media/${MEDIA_ID}`, () =>
        HttpResponse.json(errorBody("NOT_FOUND", "Not found."), { status: 404 }),
      ),
    );
    renderApp(`/library/${MEDIA_ID}/edit`);

    expect(
      await screen.findByText("That title doesn't exist in your library."),
    ).toBeInTheDocument();
  });
});
