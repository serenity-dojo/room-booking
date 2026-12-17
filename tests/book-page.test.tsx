// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import BookPage from "@/app/book/page";
import { useSignedInMember } from "@/lib/auth-client";
import {
  ALICE,
  fillBookingForm,
  submitBookingForm,
} from "./support/booking-form-helpers";

vi.mock("@/lib/auth-client", () => ({
  useSignedInMember: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOut: vi.fn(),
}));

function jsonResponse(body: unknown, status = 200) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  } as Response;
}

describe("BookPage", () => {
  beforeEach(() => {
    // The fixtures are August 2026 bookings; pin "now" before them so they are upcoming.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-08-01T00:00:00.000Z"));
    vi.stubGlobal("fetch", vi.fn());
    vi.mocked(useSignedInMember).mockReturnValue(ALICE);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([
    ["signed out", null],
    ["not known yet", undefined],
  ])("does not ask for bookings while the member is %s", async (_label, member) => {
    vi.mocked(useSignedInMember).mockReturnValue(member);

    render(<BookPage />);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(fetch).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /book room/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryAllByRole("button", { name: "Sign in with Google" })
    ).toHaveLength(member === null ? 1 : 0);
  });

  it("fetches and displays each room's bookings from the API on load", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockImplementation((url: string) => {
      if (url.includes("roomId=boardroom")) {
        return Promise.resolve(
          jsonResponse([
            {
              id: "1",
              roomId: "boardroom",
              startTime: "2026-08-10T09:00:00.000Z",
              endTime: "2026-08-10T10:00:00.000Z",
              createdBy: "Alice Chen",
              isYours: true,
            },
          ])
        );
      }
      return Promise.resolve(jsonResponse([]));
    });

    render(<BookPage />);

    expect(
      await screen.findByText("Booked by Alice Chen (yours)")
    ).toBeInTheDocument();
    const identityHeaders = expect.objectContaining({
      headers: expect.objectContaining({
        "X-Member-Email": encodeURIComponent(ALICE.email),
      }),
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("roomId=boardroom"),
      identityHeaders
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("roomId=room-b"),
      identityHeaders
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("roomId=room-c"),
      identityHeaders
    );
  });

  it("re-fetches bookings after a successful booking so the new one appears", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    let boardroomBookings: unknown[] = [];

    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        const created = {
          id: "1",
          roomId: "boardroom",
          startTime: "2026-08-10T09:00:00.000Z",
          endTime: "2026-08-10T10:00:00.000Z",
          createdBy: "Alice Chen",
        };
        boardroomBookings = [{ ...created, isYours: true }];
        return Promise.resolve(jsonResponse(created, 201));
      }
      if (url.includes("roomId=boardroom")) {
        return Promise.resolve(jsonResponse(boardroomBookings));
      }
      return Promise.resolve(jsonResponse([]));
    });

    render(<BookPage />);

    await screen.findByText("No upcoming bookings for this room.");

    await fillBookingForm();
    await submitBookingForm();

    expect(
      await screen.findByText("Booked by Alice Chen (yours)")
    ).toBeInTheDocument();
  });

  it("drops a booking that has ended since the last load when the bookings are re-fetched", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    const ending = {
      id: "1",
      roomId: "boardroom",
      startTime: "2026-08-10T09:00:00.000Z",
      endTime: "2026-08-10T10:00:00.000Z",
      createdBy: "Alice Chen",
    };
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        return Promise.resolve(jsonResponse({ ...ending, id: "2" }, 201));
      }
      if (url.includes("roomId=boardroom")) {
        return Promise.resolve(jsonResponse([{ ...ending, isYours: true }]));
      }
      return Promise.resolve(jsonResponse([]));
    });

    render(<BookPage />);
    expect(
      await screen.findByText("Booked by Alice Chen (yours)")
    ).toBeInTheDocument();

    vi.setSystemTime(new Date("2026-08-11T00:00:00.000Z"));
    await fillBookingForm();
    await submitBookingForm();

    expect(
      await screen.findByText("No upcoming bookings for this room.")
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Booked by Alice Chen (yours)")
    ).not.toBeInTheDocument();
  });

  it("shows an alert when the bookings cannot be loaded", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValue(jsonResponse({ error: "boom" }, 500));

    render(<BookPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not load bookings/i
    );
  });

  it("shows an alert when loading the bookings fails at the network", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockRejectedValue(new Error("network down"));

    render(<BookPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not load bookings/i
    );
  });

  it("re-fetches bookings after a conflict so the other booking appears", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    let boardroomBookings: unknown[] = [];

    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        boardroomBookings = [
          {
            id: "9",
            roomId: "boardroom",
            startTime: "2026-08-10T09:00:00.000Z",
            endTime: "2026-08-10T10:00:00.000Z",
            createdBy: "Bob Ndlovu",
            isYours: false,
          },
        ];
        return Promise.resolve(jsonResponse({ error: "taken" }, 409));
      }
      if (url.includes("roomId=boardroom")) {
        return Promise.resolve(jsonResponse(boardroomBookings));
      }
      return Promise.resolve(jsonResponse([]));
    });

    render(<BookPage />);

    await screen.findByText("No upcoming bookings for this room.");

    await fillBookingForm();
    await submitBookingForm();

    expect(await screen.findByText("Booked by Bob Ndlovu")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/already booked/i);
  });

  it("shows the API's reason when a booking is rejected as invalid", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockImplementation((_url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        return Promise.resolve(
          jsonResponse(
            { error: "A booking's start time must be in the future" },
            400
          )
        );
      }
      return Promise.resolve(jsonResponse([]));
    });

    render(<BookPage />);

    await screen.findByText("No upcoming bookings for this room.");

    await fillBookingForm({
      start: "2020-01-01T09:00",
      end: "2020-01-01T10:00",
    });
    await submitBookingForm();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A booking's start time must be in the future"
    );
  });

  it("keeps the newest bookings when an older load finishes last", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    const created = {
      id: "1",
      roomId: "boardroom",
      startTime: "2026-08-10T09:00:00.000Z",
      endTime: "2026-08-10T10:00:00.000Z",
      createdBy: "Alice Chen",
    };
    let finishSlowInitialLoad: (response: Response) => void = () => {};
    let boardroomLoads = 0;

    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        return Promise.resolve(jsonResponse(created, 201));
      }
      if (url.includes("roomId=boardroom")) {
        boardroomLoads += 1;
        if (boardroomLoads === 1) {
          return new Promise<Response>((resolve) => {
            finishSlowInitialLoad = resolve;
          });
        }
        return Promise.resolve(jsonResponse([{ ...created, isYours: true }]));
      }
      return Promise.resolve(jsonResponse([]));
    });

    render(<BookPage />);

    await fillBookingForm();
    await submitBookingForm();
    await screen.findByText("Booked by Alice Chen (yours)");

    finishSlowInitialLoad(jsonResponse([]));

    await waitFor(() => expect(boardroomLoads).toBe(2));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByText("Booked by Alice Chen (yours)")).toBeInTheDocument();
  });
});
