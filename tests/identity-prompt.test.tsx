// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import IdentityPrompt from "@/app/book/IdentityPrompt";

async function submit(name: string, email: string) {
  if (name) await userEvent.type(screen.getByLabelText("Your name"), name);
  if (email) await userEvent.type(screen.getByLabelText("Your email"), email);
  await userEvent.click(screen.getByRole("button", { name: /continue/i }));
}

describe("IdentityPrompt", () => {
  it("identifies the member with a trimmed name and a trimmed, lower-cased email", async () => {
    const onIdentify = vi.fn();
    render(<IdentityPrompt onIdentify={onIdentify} />);

    await submit("  Alice Chen ", " Alice@Example.COM ");

    expect(onIdentify).toHaveBeenCalledWith({
      email: "alice@example.com",
      name: "Alice Chen",
    });
  });

  it("shows an alert about the email and does not identify the member when the email is not valid", async () => {
    const onIdentify = vi.fn();
    render(<IdentityPrompt onIdentify={onIdentify} />);

    await submit("Alice Chen", "alice");

    expect(await screen.findByRole("alert")).toHaveTextContent(/email/i);
    expect(onIdentify).not.toHaveBeenCalled();
  });
});
