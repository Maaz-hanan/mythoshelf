import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { errorBody, noContent, sessionServer, testUser } from "../../test/fixtures";
import { renderApp } from "../../test/renderApp";
import { server } from "../../test/server";

const sessionBody = { data: { user: testUser, csrfToken: "csrf-test-token" } };

describe("login page", () => {
  it("logs in and lands on the home page", async () => {
    const state = sessionServer("out");
    server.use(
      http.post("*/api/v1/auth/login", async ({ request }) => {
        expect(await request.json()).toEqual({ email: "ada@example.test", password: "correct horse 1" });
        state.loggedIn = true; // from now on /auth/me answers "logged in"
        return HttpResponse.json(sessionBody);
      }),
    );
    const user = userEvent.setup();
    renderApp("/login", state);

    await user.type(await screen.findByLabelText("Email"), "  Ada@Example.test ");
    await user.type(screen.getByLabelText("Password"), "correct horse 1");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Welcome, Ada" })).toBeInTheDocument();
  });

  it("shows the server's message when the credentials are wrong", async () => {
    server.use(
      http.post("*/api/v1/auth/login", () =>
        HttpResponse.json(errorBody("INVALID_CREDENTIALS", "Incorrect email or password."), { status: 401 }),
      ),
    );
    const user = userEvent.setup();
    renderApp("/login", sessionServer("out"));

    await user.type(await screen.findByLabelText("Email"), "ada@example.test");
    await user.type(screen.getByLabelText("Password"), "wrong-password-1");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Incorrect email or password.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Log in" })).toBeInTheDocument();
  });

  it("validates in the browser first and sends nothing when the form is empty", async () => {
    // No login handler is registered: if the form tried to call the API, MSW would fail the test.
    const user = userEvent.setup();
    renderApp("/login", sessionServer("out"));

    await user.click(await screen.findByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
  });

  it("returns to the page the visitor first asked for", async () => {
    const state = sessionServer("out");
    server.use(
      http.post("*/api/v1/auth/login", () => {
        state.loggedIn = true;
        return HttpResponse.json(sessionBody);
      }),
    );
    const user = userEvent.setup();
    renderApp("/profile", state); // guard bounces to /login with from=/profile

    await user.type(await screen.findByLabelText("Email"), "ada@example.test");
    await user.type(screen.getByLabelText("Password"), "correct horse 1");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Your profile" })).toBeInTheDocument();
  });
});

describe("register page", () => {
  it("creates the account and logs in", async () => {
    const state = sessionServer("out");
    let sent: unknown;
    server.use(
      http.post("*/api/v1/auth/register", async ({ request }) => {
        sent = await request.json();
        state.loggedIn = true;
        return HttpResponse.json(sessionBody, { status: 201 });
      }),
    );
    const user = userEvent.setup();
    renderApp("/register", state);

    await user.type(await screen.findByLabelText("Email"), "ada@example.test");
    await user.type(screen.getByLabelText("Username"), "Ada_L");
    await user.type(screen.getByLabelText("Password"), "Tr1cky-passphrase-77");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Welcome, Ada" })).toBeInTheDocument();
    // Blank display name is left out so the server falls back to the username; email/username are normalised.
    expect(sent).toEqual({ email: "ada@example.test", username: "ada_l", password: "Tr1cky-passphrase-77" });
  });

  it("puts a server 'already taken' error under the right field", async () => {
    server.use(
      http.post("*/api/v1/auth/register", () =>
        HttpResponse.json(
          errorBody("CONFLICT", "That username is taken.", [{ path: "username", message: "That username is taken." }]),
          { status: 409 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderApp("/register", sessionServer("out"));

    await user.type(await screen.findByLabelText("Email"), "ada@example.test");
    await user.type(screen.getByLabelText("Username"), "ada_l");
    await user.type(screen.getByLabelText("Password"), "Tr1cky-passphrase-77");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    const field = screen.getByLabelText("Username");
    await waitFor(() => expect(field).toHaveAttribute("aria-invalid", "true"));
    expect(screen.getByText("That username is taken.")).toBeInTheDocument();
  });

  it("rejects a short password and a reserved username before calling the API", async () => {
    const user = userEvent.setup();
    renderApp("/register", sessionServer("out"));

    await user.type(await screen.findByLabelText("Email"), "ada@example.test");
    await user.type(screen.getByLabelText("Username"), "admin");
    await user.type(screen.getByLabelText("Password"), "short");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("This username is reserved.")).toBeInTheDocument();
    expect(screen.getByText("Use at least 10 characters.")).toBeInTheDocument();
  });
});

describe("forgot password page", () => {
  it("shows the same message whatever the server knows about the address", async () => {
    server.use(
      http.post("*/api/v1/auth/forgot-password", () => HttpResponse.json({ data: { accepted: true } }, { status: 202 })),
    );
    const user = userEvent.setup();
    renderApp("/forgot-password", sessionServer("out"));

    await user.type(await screen.findByLabelText("Email"), "nobody@example.test");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(await screen.findByText(/If an account exists for that address/)).toBeInTheDocument();
  });
});

describe("reset password page", () => {
  it("explains a link without a token", async () => {
    renderApp("/reset-password", sessionServer("out"));

    expect(await screen.findByRole("heading", { name: "This link doesn't work" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/forgot-password");
  });

  it("sets the new password using the token from the link", async () => {
    let sent: unknown;
    server.use(
      http.post("*/api/v1/auth/reset-password", async ({ request }) => {
        sent = await request.json();
        return noContent();
      }),
    );
    const user = userEvent.setup();
    renderApp("/reset-password?token=abc123", sessionServer("out"));

    await user.type(await screen.findByLabelText("New password"), "Tr1cky-passphrase-77");
    await user.type(screen.getByLabelText("Repeat new password"), "Tr1cky-passphrase-77");
    await user.click(screen.getByRole("button", { name: "Change password" }));

    expect(await screen.findByRole("heading", { name: "Password changed" })).toBeInTheDocument();
    expect(sent).toEqual({ token: "abc123", newPassword: "Tr1cky-passphrase-77" });
  });

  it("catches mismatching passwords in the browser", async () => {
    const user = userEvent.setup();
    renderApp("/reset-password?token=abc123", sessionServer("out"));

    await user.type(await screen.findByLabelText("New password"), "Tr1cky-passphrase-77");
    await user.type(screen.getByLabelText("Repeat new password"), "Different-passphrase-1");
    await user.click(screen.getByRole("button", { name: "Change password" }));

    expect(await screen.findByText("The two passwords don't match.")).toBeInTheDocument();
  });

  it("switches to the 'link doesn't work' screen when the server says the token is invalid", async () => {
    server.use(
      http.post("*/api/v1/auth/reset-password", () =>
        HttpResponse.json(errorBody("INVALID_TOKEN", "Invalid or expired link."), { status: 400 }),
      ),
    );
    const user = userEvent.setup();
    renderApp("/reset-password?token=old", sessionServer("out"));

    await user.type(await screen.findByLabelText("New password"), "Tr1cky-passphrase-77");
    await user.type(screen.getByLabelText("Repeat new password"), "Tr1cky-passphrase-77");
    await user.click(screen.getByRole("button", { name: "Change password" }));

    expect(await screen.findByRole("heading", { name: "This link doesn't work" })).toBeInTheDocument();
  });
});

describe("verify email page", () => {
  it("does nothing until the button is pressed, then confirms", async () => {
    let calls = 0;
    server.use(
      http.post("*/api/v1/auth/verify-email", () => {
        calls += 1;
        return noContent();
      }),
    );
    const user = userEvent.setup();
    renderApp("/verify-email?token=tok", sessionServer("out"));

    const button = await screen.findByRole("button", { name: "Confirm my email" });
    expect(calls).toBe(0); // opening the page must not spend the one-time token

    await user.click(button);

    expect(await screen.findByRole("heading", { name: "Email confirmed" })).toBeInTheDocument();
    expect(calls).toBe(1);
  });

  it("says so when the link is invalid or used", async () => {
    server.use(
      http.post("*/api/v1/auth/verify-email", () =>
        HttpResponse.json(errorBody("INVALID_TOKEN", "Invalid or expired link."), { status: 400 }),
      ),
    );
    const user = userEvent.setup();
    renderApp("/verify-email?token=used", sessionServer("out"));

    await user.click(await screen.findByRole("button", { name: "Confirm my email" }));

    expect(await screen.findByText(/invalid, already used, or expired/)).toBeInTheDocument();
  });

  it("removes the banner once a logged-in user has verified", async () => {
    const state = sessionServer("in", { ...testUser, emailVerified: false });
    server.use(
      http.post("*/api/v1/auth/verify-email", () => {
        state.user = { ...state.user, emailVerified: true };
        return noContent();
      }),
    );
    const user = userEvent.setup();
    renderApp("/verify-email?token=tok", state);

    expect(await screen.findByText(/Please verify your email address/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Confirm my email" }));

    expect(await screen.findByRole("heading", { name: "Email confirmed" })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/Please verify your email address/)).not.toBeInTheDocument());
  });
});

