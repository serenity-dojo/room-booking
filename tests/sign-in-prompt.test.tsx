// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SignInPrompt from "@/app/book/SignInPrompt";

describe("SignInPrompt", () => {
  it("starts the sign-in when the button is pressed", async () => {
    const onSignIn = vi.fn(async () => {});
    render(<SignInPrompt onSignIn={onSignIn} />);

    await userEvent.click(
      screen.getByRole("button", { name: "Sign in with Google" })
    );

    expect(onSignIn).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows an alert, and can be tried again, when the sign-in cannot be started", async () => {
    render(
      <SignInPrompt
        onSignIn={async () => {
          throw new Error("network down");
        }}
      />
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Sign in with Google" })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not start the sign-in/i
    );
    expect(
      screen.getByRole("button", { name: "Sign in with Google" })
    ).toBeEnabled();
  });
});
