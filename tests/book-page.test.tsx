// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BookPage from "@/app/book/page";

function jsonResponse(body: unknown, status = 200) {
  return {
    status,
    json: async () => body,
  } as Response;
}

describe("BookPage", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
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
            },
          ])
        );
      }
      return Promise.resolve(jsonResponse([]));
    });

    render(<BookPage />);

    expect(await screen.findByText("Booked by Alice Chen")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("roomId=boardroom")
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("roomId=room-b")
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("roomId=room-c")
    );
  });

  it("re-fetches bookings after a successful booking so the new one appears", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    let boardroomBookings: unknown[] = [];

    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        boardroomBookings = [
          {
            id: "1",
            roomId: "boardroom",
            startTime: "2026-08-10T09:00:00.000Z",
            endTime: "2026-08-10T10:00:00.000Z",
            createdBy: "Alice Chen",
          },
        ];
        return Promise.resolve(jsonResponse({ id: "1" }, 201));
      }
      if (url.includes("roomId=boardroom")) {
        return Promise.resolve(jsonResponse(boardroomBookings));
      }
      return Promise.resolve(jsonResponse([]));
    });

    render(<BookPage />);

    await screen.findByText("No bookings for this room today.");

    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-08-10T09:00" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-08-10T10:00" },
    });
    await userEvent.type(screen.getByLabelText("Your name"), "Alice Chen");
    await userEvent.click(screen.getByRole("button", { name: /book room/i }));

    expect(await screen.findByText("Booked by Alice Chen")).toBeInTheDocument();
  });
});
