import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { errorBody, testUser } from "../../test/fixtures";
import { renderApp } from "../../test/renderApp";
import { server } from "../../test/server";

describe("profile page", () => {
  it("saves changes, sends only the editable fields and confirms", async () => {
    let sent: unknown;
    let csrf: string | null = null;
    server.use(
      http.patch("*/api/v1/users/me", async ({ request }) => {
        sent = await request.json();
        csrf = request.headers.get("x-csrf-token");
        return HttpResponse.json({ data: { user: { ...testUser, displayName: "Ada Lovelace", bio: "Maths." } } });
      }),
    );
    const user = userEvent.setup();
    renderApp("/profile");

    const name = await screen.findByLabelText("Display name");
    expect(name).toHaveValue("Ada");
    await user.clear(name);
    await user.type(name, "Ada Lovelace");
    await user.type(screen.getByLabelText("Bio"), "Maths.");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Profile saved.")).toBeInTheDocument();
    expect(sent).toEqual({ displayName: "Ada Lovelace", username: "ada_l", bio: "Maths." });
    expect(csrf).toBe("csrf-test-token");
  });

  it("shows a server error next to the username field", async () => {
    server.use(
      http.patch("*/api/v1/users/me", () =>
        HttpResponse.json(
          errorBody("CONFLICT", "That username is taken.", [{ path: "username", message: "That username is taken." }]),
          { status: 409 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderApp("/profile");

    const field = await screen.findByLabelText("Username");
    await user.clear(field);
    await user.type(field, "taken_name");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("That username is taken.")).toBeInTheDocument();
  });

  it("blocks an empty display name in the browser", async () => {
    const user = userEvent.setup();
    renderApp("/profile");

    await user.clear(await screen.findByLabelText("Display name"));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Enter a display name.")).toBeInTheDocument();
  });
});
