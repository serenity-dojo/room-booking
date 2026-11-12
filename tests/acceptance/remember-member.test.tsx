// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BookPage from "@/app/book/page";

// The rule lives in the browser (what the page remembers), so these examples
// render the real page and read the identity headers it sends to the API.

const created = {
  id: "1",
  roomId: "boardroom",
  startTime: "2026-08-10T03:30:00.000Z",
  endTime: "2026-08-10T04:30:00.000Z",
  createdBy: "Alice Chen",
};

function jsonResponse(body: unknown, status = 200) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  } as Response;
}

function postedHeaders(fetchMock: ReturnType<typeof vi.fn>) {
  const post = fetchMock.mock.calls.find(
    ([, init]) => (init as RequestInit | undefined)?.method === "POST"
  );
  return (post?.[1] as RequestInit | undefined)?.headers as
    | Record<string, string>
    | undefined;
}

async function sayWhoYouAre(name: string, email: string) {
  await userEvent.type(await screen.findByLabelText("Your name"), name);
  await userEvent.type(screen.getByLabelText("Your email"), email);
  await userEvent.click(screen.getByRole("button", { name: /continue/i }));
}

async function bookASlot() {
  fireEvent.change(await screen.findByLabelText("Start"), {
    target: { value: "2026-08-10T09:00" },
  });
  fireEvent.change(screen.getByLabelText("End"), {
    target: { value: "2026-08-10T10:00" },
  });
  await userEvent.click(screen.getByRole("button", { name: /book room/i }));
  await screen.findByRole("status");
}

describe("Book a room", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    window.localStorage.clear();
    fetchMock = vi.fn((_url: string, init?: RequestInit) =>
      Promise.resolve(
        init?.method === "POST" ? jsonResponse(created, 201) : jsonResponse([])
      )
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("Must remember who the member is between visits", () => {
    it("the one where a member enters their name and email once, and the next visit goes straight to the booking form as that member", async () => {
      const firstVisit = render(<BookPage />);
      await sayWhoYouAre("Alice Chen", "alice@example.com");
      expect(
        await screen.findByRole("button", { name: /book room/i })
      ).toBeInTheDocument();
      firstVisit.unmount();

      render(<BookPage />);

      expect(
        await screen.findByRole("button", { name: /book room/i })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /continue/i })
      ).not.toBeInTheDocument();

      await bookASlot();

      expect(postedHeaders(fetchMock)).toMatchObject({
        "X-Member-Email": encodeURIComponent("alice@example.com"),
        "X-Member-Name": encodeURIComponent("Alice Chen"),
      });
    });

    it("the one where a member who hasn't said who they are cannot book, because the booking form is not offered until they do", async () => {
      render(<BookPage />);

      expect(
        await screen.findByRole("button", { name: /continue/i })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /book room/i })
      ).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Start")).not.toBeInTheDocument();
    });

    it("the one where a member chooses 'Not you?' and enters a different name and email, and later bookings are recorded as the new member", async () => {
      render(<BookPage />);
      await sayWhoYouAre("Alice Chen", "alice@example.com");
      await screen.findByRole("button", { name: /book room/i });

      await userEvent.click(screen.getByRole("button", { name: /not you\?/i }));
      await sayWhoYouAre("Bob Ndlovu", "bob@example.com");
      await bookASlot();

      expect(postedHeaders(fetchMock)).toMatchObject({
        "X-Member-Email": encodeURIComponent("bob@example.com"),
        "X-Member-Name": encodeURIComponent("Bob Ndlovu"),
      });
    });
  });
});
