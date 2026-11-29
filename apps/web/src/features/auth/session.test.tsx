import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { errorBody, noContent, sessionServer, testUser } from "../../test/fixtures";
import { renderApp } from "../../test/renderApp";
import { server } from "../../test/server";

describe("session behaviour", () => {
  it("log out calls the API with the CSRF token and returns to the login page", async () => {
    let csrf: string | null = null;
    server.use(
      http.post("*/api/v1/auth/logout", ({ request }) => {
        csrf = request.headers.get("x-csrf-token");
        return noContent();
      }),
    );
    const user = userEvent.setup();
    renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Log in" })).toBeInTheDocument();
    expect(csrf).toBe("csrf-test-token");
  });

  it("treats a 401 during any request as 'logged out'", async () => {
    const state = sessionServer("in");
    server.use(
      http.patch("*/api/v1/users/me", () => {
        state.loggedIn = false; // session expired meanwhile
        return HttpResponse.json(errorBody("UNAUTHENTICATED", "Please log in."), { status: 401 });
      }),
    );
    const user = userEvent.setup();
    renderApp("/profile", state);

    const name = await screen.findByLabelText("Display name");
    await user.clear(name);
    await user.type(name, "Ada L");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Log in" })).toBeInTheDocument();
  });

  it("offers a resend button to users with an unverified email", async () => {
    let sent = 0;
    server.use(
      http.post("*/api/v1/auth/resend-verification", () => {
        sent += 1;
        return HttpResponse.json({ data: { accepted: true } }, { status: 202 });
      }),
    );
    const user = userEvent.setup();
    renderApp("/", sessionServer("in", { ...testUser, emailVerified: false }));

    await user.click(await screen.findByRole("button", { name: "Resend email" }));

    expect(await screen.findByText("Verification email sent. Check your inbox.")).toBeInTheDocument();
    expect(sent).toBe(1);
  });

  it("shows no banner when the email is verified", async () => {
    renderApp("/");

    await screen.findByRole("heading", { level: 1, name: "Welcome, Ada" });
    expect(screen.queryByText(/Please verify your email address/)).not.toBeInTheDocument();
  });
});

describe("login/signup links", () => {
  it("are shown to logged-out visitors only", async () => {
    renderApp("/forgot-password", sessionServer("out"));

    const nav = await screen.findByRole("navigation", { name: "Main" });
    await waitFor(() => expect(nav).toHaveTextContent("Sign up"));
    expect(nav).not.toHaveTextContent("Profile");
  });
});
