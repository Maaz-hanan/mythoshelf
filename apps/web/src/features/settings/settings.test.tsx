import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { errorBody, noContent } from "../../test/fixtures";
import { renderApp } from "../../test/renderApp";
import { server } from "../../test/server";

async function fillPasswordForm(user: ReturnType<typeof userEvent.setup>, current: string, next: string, again = next) {
  await user.type(await screen.findByLabelText("Current password"), current);
  await user.type(screen.getByLabelText("New password"), next);
  await user.type(screen.getByLabelText("Repeat new password"), again);
  await user.click(screen.getByRole("button", { name: "Change password" }));
}

describe("change password", () => {
  it("sends current and new password and confirms", async () => {
    let sent: unknown;
    server.use(
      http.patch("*/api/v1/users/me/password", async ({ request }) => {
        sent = await request.json();
        return noContent();
      }),
    );
    const user = userEvent.setup();
    renderApp("/settings");

    await fillPasswordForm(user, "Old-passphrase-1", "Tr1cky-passphrase-77");

    expect(await screen.findByText(/Password changed/)).toBeInTheDocument();
    expect(sent).toEqual({ currentPassword: "Old-passphrase-1", newPassword: "Tr1cky-passphrase-77" });
    expect(screen.getByLabelText("Current password")).toHaveValue(""); // form cleared
  });

  it("shows the server's message for a wrong current password", async () => {
    server.use(
      http.patch("*/api/v1/users/me/password", () =>
        HttpResponse.json(errorBody("VALIDATION_ERROR", "Your current password is incorrect."), { status: 400 }),
      ),
    );
    const user = userEvent.setup();
    renderApp("/settings");

    await fillPasswordForm(user, "wrong-current-1", "Tr1cky-passphrase-77");

    expect(await screen.findByText("Your current password is incorrect.")).toBeInTheDocument();
  });

  it("catches mismatching new passwords in the browser", async () => {
    const user = userEvent.setup();
    renderApp("/settings");

    await fillPasswordForm(user, "Old-passphrase-1", "Tr1cky-passphrase-77", "Different-passphrase-1");

    expect(await screen.findByText("The two passwords don't match.")).toBeInTheDocument();
  });
});

describe("delete account", () => {
  it("needs a second step and the password, then logs out", async () => {
    let sent: unknown;
    server.use(
      http.delete("*/api/v1/users/me", async ({ request }) => {
        sent = await request.json();
        return noContent();
      }),
    );
    const user = userEvent.setup();
    renderApp("/settings");

    expect(screen.queryByLabelText("Confirm with your password")).not.toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Delete my account…" }));
    await user.type(screen.getByLabelText("Confirm with your password"), "Old-passphrase-1");
    await user.click(screen.getByRole("button", { name: "Permanently delete my account" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Log in" })).toBeInTheDocument();
    expect(sent).toEqual({ password: "Old-passphrase-1" });
  });

  it("can be cancelled", async () => {
    const user = userEvent.setup();
    renderApp("/settings");

    await user.click(await screen.findByRole("button", { name: "Delete my account…" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByRole("button", { name: "Delete my account…" })).toBeInTheDocument();
  });
});
