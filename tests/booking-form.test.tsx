// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BookingForm, { type BookingClient } from "@/app/book/BookingForm";
import type { Booking, PublicBooking } from "@/domain/booking";
import { ROOMS } from "@/domain/rooms";
import {
  ALICE,
  bookingFor,
  cancelFailsWith,
  changeTimeFailsWith,
  deferred,
  failsWith,
  fillBookingForm,
  recordingClient,
  submitBookingForm,
} from "./support/booking-form-helpers";

// The schedule fixtures are August 2026 bookings; this "now" is before all of them.
const BEFORE_FIXTURES = Date.parse("2026-08-01T00:00:00.000Z");

function renderForm(
  client: BookingClient,
  {
    rooms = [ROOMS[0]],
    bookings = [],
    now = BEFORE_FIXTURES,
  }: {
    rooms?: typeof ROOMS[number][];
    bookings?: PublicBooking[];
    now?: number;
  } = {}
) {
  return render(
    <BookingForm
      rooms={rooms}
      bookings={bookings}
      now={now}
      client={client}
      member={ALICE}
    />
  );
}

function bookingAt(
  id: string,
  roomId: Booking["roomId"],
  startTime: string,
  endTime: string,
  createdBy: string,
  isYours = false
): PublicBooking {
  return { id, roomId, startTime, endTime, createdBy, isYours };
}

describe("BookingForm submitting", () => {
  it("shows an alert containing 'already booked' when the room is taken", async () => {
    const { client } = recordingClient(failsWith(409));
    renderForm(client);

    await fillBookingForm();
    await submitBookingForm();

    expect(await screen.findByRole("alert")).toHaveTextContent(/already booked/i);
  });

  it("shows a confirmation and no alert when the booking is created", async () => {
    const { client } = recordingClient();
    renderForm(client);

    await fillBookingForm();
    await submitBookingForm();

    expect(await screen.findByRole("status")).toHaveTextContent(/booked/i);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("clears a previous alert once a later submit succeeds", async () => {
    let attempts = 0;
    const { client } = recordingClient(async (input) => {
      attempts += 1;
      if (attempts === 1) return failsWith(409)();
      return bookingFor(input);
    });
    renderForm(client);
    await fillBookingForm();

    await submitBookingForm();
    expect(await screen.findByRole("alert")).toHaveTextContent(/already booked/i);

    await submitBookingForm();
    expect(await screen.findByRole("status")).toHaveTextContent(/booked/i);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows a generic alert for an unexpected error status", async () => {
    const { client } = recordingClient(failsWith(500));
    renderForm(client);

    await fillBookingForm();
    await submitBookingForm();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /something went wrong/i
    );
  });

  it("shows the server's reason when the booking is rejected as invalid", async () => {
    const { client } = recordingClient(
      failsWith(400, { error: "A booking must be at least 1 minute long" })
    );
    renderForm(client);

    await fillBookingForm({ end: "2026-08-10T09:00" });
    await submitBookingForm();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A booking must be at least 1 minute long"
    );
  });

  it("falls back to a generic alert when a 400 carries no reason", async () => {
    const { client } = recordingClient(failsWith(400));
    renderForm(client);

    await fillBookingForm();
    await submitBookingForm();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /something went wrong/i
    );
  });

  it("re-enables the form and shows an alert when the request fails at the network", async () => {
    const { client } = recordingClient(async () => {
      throw new Error("network down");
    });
    renderForm(client);
    await fillBookingForm();

    await submitBookingForm();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /something went wrong/i
    );
    expect(screen.getByRole("button", { name: /book room/i })).not.toBeDisabled();
  });

  it("sends the typed local time to the client as a UTC ISO instant", async () => {
    const { client, calls } = recordingClient();
    renderForm(client);

    await fillBookingForm();
    await submitBookingForm();
    await screen.findByRole("status");

    // vitest pins the browser zone to Asia/Kolkata (UTC+5:30).
    expect(calls).toEqual([
      {
        roomId: "boardroom",
        startTime: "2026-08-10T03:30:00.000Z",
        endTime: "2026-08-10T04:30:00.000Z",
      },
    ]);
  });

  it("sends the remembered member as the identity, not in the booking details", async () => {
    const { client, identities } = recordingClient();
    renderForm(client);

    await fillBookingForm();
    await submitBookingForm();
    await screen.findByRole("status");

    expect(identities).toEqual([ALICE]);
  });

  it("says who the booking is for", () => {
    renderForm(recordingClient().client);

    expect(screen.getByText("Booking as Alice Chen")).toBeInTheDocument();
  });
});

describe("BookingForm while a request is in flight", () => {
  it("disables the submit button until the request settles", async () => {
    const pending = deferred<Booking>();
    const { client } = recordingClient(() => pending.promise);
    renderForm(client);
    await fillBookingForm();

    await submitBookingForm();
    const button = screen.getByRole("button", { name: /book room/i });
    expect(button).toBeDisabled();

    pending.resolve({
      id: "1",
      roomId: "boardroom",
      startTime: "2026-08-10T03:30:00.000Z",
      endTime: "2026-08-10T04:30:00.000Z",
      createdBy: "Alice Chen",
    });
    await screen.findByRole("status");

    expect(button).not.toBeDisabled();
  });

  it("ignores a second submit event while the first is in flight", async () => {
    const pending = deferred<Booking>();
    const { client, calls } = recordingClient(() => pending.promise);
    renderForm(client);
    await fillBookingForm();
    const form = screen
      .getByRole("button", { name: /book room/i })
      .closest("form")!;

    fireEvent.submit(form);
    fireEvent.submit(form);
    pending.resolve({
      id: "1",
      roomId: "boardroom",
      startTime: "2026-08-10T03:30:00.000Z",
      endTime: "2026-08-10T04:30:00.000Z",
      createdBy: "Alice Chen",
    });
    await screen.findByRole("status");

    expect(calls).toHaveLength(1);
  });

  it("ignores a rapid double-click on the submit button", async () => {
    const pending = deferred<Booking>();
    const { client, calls } = recordingClient(() => pending.promise);
    renderForm(client);
    await fillBookingForm();

    await userEvent.dblClick(screen.getByRole("button", { name: /book room/i }));
    pending.resolve({
      id: "1",
      roomId: "boardroom",
      startTime: "2026-08-10T03:30:00.000Z",
      endTime: "2026-08-10T04:30:00.000Z",
      createdBy: "Alice Chen",
    });
    await screen.findByRole("status");

    expect(calls).toHaveLength(1);
  });
});

describe("BookingForm validation and messages", () => {
  it("does not submit and shows an alert when required fields are empty", async () => {
    const { client, calls } = recordingClient();
    renderForm(client);

    await submitBookingForm();

    expect(await screen.findByRole("alert")).toHaveTextContent(/fill in all fields/i);
    expect(calls).toHaveLength(0);
  });

  it("does not submit when there are no rooms to select", async () => {
    const { client, calls } = recordingClient();
    renderForm(client, { rooms: [] });

    await fillBookingForm();
    await submitBookingForm();

    expect(await screen.findByRole("alert")).toHaveTextContent(/fill in all fields/i);
    expect(calls).toHaveLength(0);
  });

  it("does not submit when there are no rooms and nothing is filled in", async () => {
    const { client, calls } = recordingClient();
    renderForm(client, { rooms: [] });

    await submitBookingForm();

    expect(await screen.findByRole("alert")).toHaveTextContent(/fill in all fields/i);
    expect(calls).toHaveLength(0);
  });

  it("clears the alert as soon as the user edits the form again", async () => {
    const { client } = recordingClient(failsWith(409));
    renderForm(client);
    await fillBookingForm();
    await submitBookingForm();
    expect(await screen.findByRole("alert")).toHaveTextContent(/already booked/i);

    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-08-10T11:00" },
    });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("clears the alert when a different room is selected", async () => {
    const { client } = recordingClient(failsWith(409));
    renderForm(client, { rooms: [ROOMS[0], ROOMS[1]] });
    await fillBookingForm();
    await submitBookingForm();
    expect(await screen.findByRole("alert")).toHaveTextContent(/already booked/i);

    await userEvent.selectOptions(screen.getByLabelText("Room"), "room-b");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("BookingForm room schedule", () => {
  const rooms = [ROOMS[0], ROOMS[1]];
  const bookings = [
    bookingAt(
      "1",
      "boardroom",
      "2026-08-10T09:00:00.000Z",
      "2026-08-10T10:00:00.000Z",
      "Alice Chen"
    ),
    bookingAt(
      "2",
      "room-b",
      "2026-08-10T11:00:00.000Z",
      "2026-08-10T12:00:00.000Z",
      "Bob Ndlovu"
    ),
  ];

  it("lists only the selected room's bookings, formatted with time and creator", () => {
    renderForm(recordingClient().client, { rooms, bookings });

    // Fixtures are UTC instants; vitest pins the browser zone to UTC+5:30.
    expect(screen.getByText("14:30 – 15:30")).toBeInTheDocument();
    expect(screen.getByText("Booked by Alice Chen")).toBeInTheDocument();
    expect(screen.queryByText("16:30 – 17:30")).not.toBeInTheDocument();
    expect(screen.queryByText("Booked by Bob Ndlovu")).not.toBeInTheDocument();
  });

  it('marks the viewer\'s own booking "(yours)" and leaves another member\'s booking unmarked', () => {
    renderForm(recordingClient().client, {
      bookings: [
        bookingAt(
          "1",
          "boardroom",
          "2026-08-10T09:00:00.000Z",
          "2026-08-10T10:00:00.000Z",
          "Alice Chen",
          true
        ),
        bookingAt(
          "3",
          "boardroom",
          "2026-08-10T12:00:00.000Z",
          "2026-08-10T13:00:00.000Z",
          "Carol Diaz",
          false
        ),
      ],
    });

    expect(
      screen.getByText("Booked by Alice Chen (yours)")
    ).toBeInTheDocument();
    expect(screen.getByText("Booked by Carol Diaz")).toBeInTheDocument();
  });

  it("shows the empty state when the selected room has no bookings", () => {
    renderForm(recordingClient().client, { rooms, bookings: [bookings[1]] });

    expect(
      screen.getByText("No upcoming bookings for this room.")
    ).toBeInTheDocument();
  });

  it("shows each booking's date, not a single date for the whole panel", () => {
    renderForm(recordingClient().client, {
      bookings: [
        bookingAt("1", "boardroom", "2026-08-10T03:30:00.000Z", "2026-08-10T04:30:00.000Z", "Alice Chen"),
        bookingAt("2", "boardroom", "2026-09-02T03:30:00.000Z", "2026-09-02T04:30:00.000Z", "Bob Ndlovu"),
      ],
    });

    expect(screen.getByText("Monday 10 August")).toBeInTheDocument();
    expect(screen.getByText("Wednesday 2 September")).toBeInTheDocument();
    expect(screen.queryByText(/today/i)).not.toBeInTheDocument();
  });

  it("lists bookings in chronological order whatever order they arrive in", () => {
    renderForm(recordingClient().client, {
      bookings: [
        bookingAt("1", "boardroom", "2026-08-10T09:00:00.000Z", "2026-08-10T10:00:00.000Z", "Later Person"),
        bookingAt("2", "boardroom", "2026-08-10T03:30:00.000Z", "2026-08-10T04:30:00.000Z", "Earlier Person"),
      ],
    });

    const items = screen.getAllByRole("listitem").map((item) => item.textContent);

    expect(items[0]).toContain("Earlier Person");
    expect(items[1]).toContain("Later Person");
  });

  it("marks a booking that ends on a later day", () => {
    renderForm(recordingClient().client, {
      bookings: [
        bookingAt("1", "boardroom", "2026-08-10T17:30:00.000Z", "2026-08-10T20:30:00.000Z", "Night Owl"),
      ],
    });

    expect(screen.getByText("23:00 – 02:00 (+1 day)")).toBeInTheDocument();
  });

  it("switches the displayed bookings when a different room is selected", async () => {
    renderForm(recordingClient().client, { rooms, bookings });
    expect(screen.getByText("Booked by Alice Chen")).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText("Room"), "room-b");

    expect(screen.getByText("Booked by Bob Ndlovu")).toBeInTheDocument();
    expect(screen.queryByText("Booked by Alice Chen")).not.toBeInTheDocument();
  });
});

describe("BookingForm room schedule hides ended bookings", () => {
  const NOW = "2026-08-10T14:00:00.000Z";

  it("the one where a booking that ended an hour ago is not listed but a later one is", () => {
    renderForm(recordingClient().client, {
      now: Date.parse(NOW),
      bookings: [
        bookingAt("1", "boardroom", "2026-08-10T12:00:00.000Z", "2026-08-10T13:00:00.000Z", "Ended Person"),
        bookingAt("2", "boardroom", "2026-08-10T15:00:00.000Z", "2026-08-10T16:00:00.000Z", "Upcoming Person"),
      ],
    });

    expect(screen.queryByText("Booked by Ended Person")).not.toBeInTheDocument();
    expect(screen.getByText("Booked by Upcoming Person")).toBeInTheDocument();
  });

  it("the one where a booking that ends exactly now is hidden but one ending a millisecond later is shown", () => {
    renderForm(recordingClient().client, {
      now: Date.parse(NOW),
      bookings: [
        bookingAt("1", "boardroom", "2026-08-10T13:00:00.000Z", NOW, "Just Ended"),
        bookingAt("2", "boardroom", "2026-08-10T13:00:00.000Z", "2026-08-10T14:00:00.001Z", "Nearly Ended"),
      ],
    });

    expect(screen.queryByText("Booked by Just Ended")).not.toBeInTheDocument();
    expect(screen.getByText("Booked by Nearly Ended")).toBeInTheDocument();
  });

  it("the one where every booking in the room has ended and the schedule says there are no upcoming bookings", () => {
    renderForm(recordingClient().client, {
      now: Date.parse(NOW),
      bookings: [
        bookingAt("1", "boardroom", "2026-08-10T12:00:00.000Z", "2026-08-10T13:00:00.000Z", "Ended Person"),
      ],
    });

    expect(
      screen.getByText("No upcoming bookings for this room.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Booked by Ended Person")).not.toBeInTheDocument();
  });

  it("the one where a booking that has started but not ended is still listed", () => {
    renderForm(recordingClient().client, {
      now: Date.parse(NOW),
      bookings: [
        bookingAt("1", "boardroom", "2026-08-10T13:30:00.000Z", "2026-08-10T14:30:00.000Z", "In Progress"),
      ],
    });

    expect(screen.getByText("Booked by In Progress")).toBeInTheDocument();
  });

  it("the one where a booking that ended in one room does not change what is listed for another room", async () => {
    renderForm(recordingClient().client, {
      now: Date.parse(NOW),
      rooms: [ROOMS[0], ROOMS[1]],
      bookings: [
        bookingAt("1", "boardroom", "2026-08-10T12:00:00.000Z", "2026-08-10T13:00:00.000Z", "Ended Person"),
        bookingAt("2", "room-b", "2026-08-10T15:00:00.000Z", "2026-08-10T16:00:00.000Z", "Upcoming Person"),
      ],
    });
    expect(
      screen.getByText("No upcoming bookings for this room.")
    ).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText("Room"), "room-b");

    expect(screen.getByText("Booked by Upcoming Person")).toBeInTheDocument();
    expect(screen.queryByText("Booked by Ended Person")).not.toBeInTheDocument();
  });
});

describe("BookingForm cancelling a booking", () => {
  const ownBooking = bookingAt(
    "1",
    "boardroom",
    "2026-08-10T09:00:00.000Z",
    "2026-08-10T10:00:00.000Z",
    "Alice Chen",
    true
  );
  const othersBooking = bookingAt(
    "2",
    "boardroom",
    "2026-08-10T11:00:00.000Z",
    "2026-08-10T12:00:00.000Z",
    "Bob Ndlovu",
    false
  );

  function itemFor(name: string): HTMLElement {
    const item = screen
      .getAllByRole("listitem")
      .find((listitem) => listitem.textContent?.includes(name));
    if (!item) throw new Error(`No list item found for "${name}"`);
    return item;
  }

  it("shows a Cancel button on the viewer's own booking but not on another member's", () => {
    renderForm(recordingClient().client, {
      bookings: [ownBooking, othersBooking],
    });

    expect(
      within(itemFor("Alice Chen")).getByRole("button", { name: /cancel/i })
    ).toBeInTheDocument();
    expect(
      within(itemFor("Bob Ndlovu")).queryByRole("button", { name: /cancel/i })
    ).not.toBeInTheDocument();
  });

  it("calls cancelBooking with the booking's id and the member's identity", async () => {
    const { client, cancelCalls, cancelIdentities } = recordingClient();
    renderForm(client, { bookings: [ownBooking] });

    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));

    expect(cancelCalls).toEqual(["1"]);
    expect(cancelIdentities).toEqual([ALICE]);
  });

  it("shows a confirmation and no alert once the booking is cancelled", async () => {
    const { client } = recordingClient();
    renderForm(client, { bookings: [ownBooking] });

    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));

    expect(await screen.findByRole("status")).toHaveTextContent(/cancelled/i);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the server's reason when cancelling is refused because the booking already started", async () => {
    const { client } = recordingClient(
      undefined,
      cancelFailsWith(400, {
        error: "A booking can no longer be cancelled once it has started",
      })
    );
    renderForm(client, { bookings: [ownBooking] });

    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A booking can no longer be cancelled once it has started"
    );
  });

  it("shows an alert saying the booking no longer exists on a 404", async () => {
    const { client } = recordingClient(undefined, cancelFailsWith(404));
    renderForm(client, { bookings: [ownBooking] });

    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /no longer exists/i
    );
  });

  it.each(["booking", "cancelling", "changing a time"])(
    "tells the member to sign in again when %s is refused with a 401",
    async (action) => {
      const { client } = recordingClient(
        failsWith(401),
        cancelFailsWith(401),
        changeTimeFailsWith(401)
      );
      renderForm(client, { bookings: [ownBooking] });

      if (action === "booking") {
        await fillBookingForm();
        await submitBookingForm();
      } else if (action === "cancelling") {
        await userEvent.click(screen.getByRole("button", { name: /cancel/i }));
      } else {
        await userEvent.click(screen.getByRole("button", { name: /edit/i }));
        await userEvent.click(screen.getByRole("button", { name: /save/i }));
      }

      expect(await screen.findByRole("alert")).toHaveTextContent(
        /sign in again/i
      );
    }
  );

  it("shows a generic alert for an unexpected cancel error status", async () => {
    const { client } = recordingClient(undefined, cancelFailsWith(500));
    renderForm(client, { bookings: [ownBooking] });

    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /something went wrong/i
    );
  });

  it("disables the Cancel button while the cancellation is in flight, then re-enables it", async () => {
    const pending = deferred<void>();
    const { client } = recordingClient(undefined, () => pending.promise);
    renderForm(client, { bookings: [ownBooking] });

    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(screen.getByRole("button", { name: /cancel/i })).toBeDisabled();

    pending.resolve();
    await screen.findByRole("status");

    expect(screen.getByRole("button", { name: /cancel/i })).not.toBeDisabled();
  });

  it("ignores a second cancel click while the first is still in flight", async () => {
    const pending = deferred<void>();
    const { client, cancelCalls } = recordingClient(
      undefined,
      () => pending.promise
    );
    renderForm(client, { bookings: [ownBooking] });

    await userEvent.dblClick(screen.getByRole("button", { name: /cancel/i }));
    pending.resolve();
    await screen.findByRole("status");

    expect(cancelCalls).toHaveLength(1);
  });
});

describe("BookingForm changing a booking's time", () => {
  const ownBooking = bookingAt(
    "1",
    "boardroom",
    "2026-08-10T09:00:00.000Z",
    "2026-08-10T10:00:00.000Z",
    "Alice Chen",
    true
  );
  const othersBooking = bookingAt(
    "2",
    "boardroom",
    "2026-08-10T11:00:00.000Z",
    "2026-08-10T12:00:00.000Z",
    "Bob Ndlovu",
    false
  );

  // vitest pins the browser zone to Asia/Kolkata (UTC+5:30).
  const NEW_START_LOCAL = "2026-08-10T09:00";
  const NEW_END_LOCAL = "2026-08-10T10:00";
  const NEW_START_UTC = "2026-08-10T03:30:00.000Z";
  const NEW_END_UTC = "2026-08-10T04:30:00.000Z";

  function itemFor(name: string): HTMLElement {
    const item = screen
      .getAllByRole("listitem")
      .find((listitem) => listitem.textContent?.includes(name));
    if (!item) throw new Error(`No list item found for "${name}"`);
    return item;
  }

  async function startEditing() {
    await userEvent.click(screen.getByRole("button", { name: /edit/i }));
  }

  async function fillNewTimes({
    start = NEW_START_LOCAL,
    end = NEW_END_LOCAL,
  }: { start?: string; end?: string } = {}) {
    fireEvent.change(screen.getByLabelText("New start"), {
      target: { value: start },
    });
    fireEvent.change(screen.getByLabelText("New end"), {
      target: { value: end },
    });
  }

  async function saveEdit() {
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
  }

  it("shows an Edit button on the viewer's own booking but not on another member's", () => {
    renderForm(recordingClient().client, {
      bookings: [ownBooking, othersBooking],
    });

    expect(
      within(itemFor("Alice Chen")).getByRole("button", { name: /edit/i })
    ).toBeInTheDocument();
    expect(
      within(itemFor("Bob Ndlovu")).queryByRole("button", { name: /edit/i })
    ).not.toBeInTheDocument();
  });

  it("prefills the edit form with the booking's current time, converted to local", async () => {
    renderForm(recordingClient().client, { bookings: [ownBooking] });

    await startEditing();

    // Fixture is 09:00-10:00 UTC, i.e. 14:30-15:30 in Asia/Kolkata.
    expect(screen.getByLabelText("New start")).toHaveValue("2026-08-10T14:30");
    expect(screen.getByLabelText("New end")).toHaveValue("2026-08-10T15:30");
  });

  it("calls changeBookingTime with the booking's id, the new UTC times and the member's identity", async () => {
    const { client, changeTimeCalls, changeTimeIdentities } = recordingClient();
    renderForm(client, { bookings: [ownBooking] });

    await startEditing();
    await fillNewTimes();
    await saveEdit();

    expect(changeTimeCalls).toEqual([
      { id: "1", times: { startTime: NEW_START_UTC, endTime: NEW_END_UTC } },
    ]);
    expect(changeTimeIdentities).toEqual([ALICE]);
  });

  it("shows a confirmation, exits edit mode, and shows no alert once the time is changed", async () => {
    const { client } = recordingClient();
    renderForm(client, { bookings: [ownBooking] });

    await startEditing();
    await fillNewTimes();
    await saveEdit();

    expect(await screen.findByRole("status")).toHaveTextContent(/changed/i);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("New start")).not.toBeInTheDocument();
  });

  it("shows the server's reason when the new time is refused as invalid", async () => {
    const { client } = recordingClient(
      undefined,
      undefined,
      changeTimeFailsWith(400, {
        error: "A booking's start time must be in the future",
      })
    );
    renderForm(client, { bookings: [ownBooking] });

    await startEditing();
    await fillNewTimes();
    await saveEdit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A booking's start time must be in the future"
    );
  });

  it("shows an alert saying the booking no longer exists on a 404", async () => {
    const { client } = recordingClient(
      undefined,
      undefined,
      changeTimeFailsWith(404)
    );
    renderForm(client, { bookings: [ownBooking] });

    await startEditing();
    await fillNewTimes();
    await saveEdit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /no longer exists/i
    );
  });

  it("shows an alert that the new time is already booked on a 409", async () => {
    const { client } = recordingClient(
      undefined,
      undefined,
      changeTimeFailsWith(409)
    );
    renderForm(client, { bookings: [ownBooking] });

    await startEditing();
    await fillNewTimes();
    await saveEdit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /already booked/i
    );
  });

  it("shows a generic alert for an unexpected error status", async () => {
    const { client } = recordingClient(
      undefined,
      undefined,
      changeTimeFailsWith(500)
    );
    renderForm(client, { bookings: [ownBooking] });

    await startEditing();
    await fillNewTimes();
    await saveEdit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /something went wrong/i
    );
  });

  it("discards the edit without saving when Discard is clicked", async () => {
    const { client, changeTimeCalls } = recordingClient();
    renderForm(client, { bookings: [ownBooking] });

    await startEditing();
    await fillNewTimes();
    await userEvent.click(screen.getByRole("button", { name: /discard/i }));

    expect(changeTimeCalls).toHaveLength(0);
    expect(screen.queryByLabelText("New start")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /edit/i })).toBeInTheDocument();
  });

  it("disables Save while the request is in flight, then re-enables it", async () => {
    const pending = deferred<Booking>();
    const { client } = recordingClient(undefined, undefined, () => pending.promise);
    renderForm(client, { bookings: [ownBooking] });

    await startEditing();
    await fillNewTimes();
    await saveEdit();
    expect(screen.getByRole("button", { name: /sav/i })).toBeDisabled();

    pending.resolve({
      id: "1",
      roomId: "boardroom",
      startTime: NEW_START_UTC,
      endTime: NEW_END_UTC,
      createdBy: "Alice Chen",
    });
    await screen.findByRole("status");
  });

  it("ignores a second Save click while the first is still in flight", async () => {
    const pending = deferred<Booking>();
    const { client, changeTimeCalls } = recordingClient(
      undefined,
      undefined,
      () => pending.promise
    );
    renderForm(client, { bookings: [ownBooking] });

    await startEditing();
    await fillNewTimes();
    await userEvent.dblClick(screen.getByRole("button", { name: /save/i }));
    pending.resolve({
      id: "1",
      roomId: "boardroom",
      startTime: NEW_START_UTC,
      endTime: NEW_END_UTC,
      createdBy: "Alice Chen",
    });
    await screen.findByRole("status");

    expect(changeTimeCalls).toHaveLength(1);
  });
});
