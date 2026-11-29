import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { TextField } from "./TextField";

describe("TextField password toggle", () => {
  it("hides the password by default and reveals it on request", async () => {
    const user = userEvent.setup();
    render(<TextField label="Password" type="password" />);

    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("type", "password");

    await user.type(input, "secret-phrase-1");
    await user.click(screen.getByRole("button", { name: "Show password" }));

    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveValue("secret-phrase-1"); // typed text survives the switch
    expect(screen.getByRole("button", { name: "Hide password", pressed: true })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(input).toHaveAttribute("type", "password");
  });

  it("names each toggle after its own field when a form has several", () => {
    render(
      <>
        <TextField label="Current password" type="password" />
        <TextField label="New password" type="password" />
      </>,
    );

    expect(screen.getByRole("button", { name: "Show current password" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show new password" })).toBeInTheDocument();
  });

  it("does not submit the surrounding form", async () => {
    let submitted = false;
    const user = userEvent.setup();
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submitted = true;
        }}
      >
        <TextField label="Password" type="password" />
      </form>,
    );

    await user.click(screen.getByRole("button", { name: "Show password" }));

    expect(submitted).toBe(false);
  });

  it("adds no toggle to other fields", () => {
    render(<TextField label="Email" type="email" />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
