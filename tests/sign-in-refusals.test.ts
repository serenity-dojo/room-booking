import { describe, expect, it } from "vitest";
import { signInFailureMessage } from "@/lib/sign-in-refusals";

describe("signInFailureMessage", () => {
  it.each(["", "?", "?room=boardroom"])("has nothing to say for %j", (search) => {
    expect(signInFailureMessage(search)).toBeUndefined();
  });

  it("says that the account needs a name", () => {
    expect(signInFailureMessage("?error=name_missing")).toMatch(/needs a name/i);
  });

  it("says that Google has not verified the email", () => {
    expect(signInFailureMessage("?error=email_not_verified")).toMatch(
      /not verified/i
    );
  });

  it.each(["access_denied", "", "toString"])(
    "gives a general reason for the code %j",
    (code) => {
      expect(signInFailureMessage(`?error=${code}`)).toBe(
        "Could not sign you in. Please try again."
      );
    }
  );

  it("never repeats text from the address, which anyone can write", () => {
    const message = signInFailureMessage(
      "?error=name_missing&error_description=Call+555-0100+for+help"
    );

    expect(message).not.toContain("555-0100");
  });
});
