// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BookingForm from "@/app/book/BookingForm";

describe("BookingForm", () => {
  it("shows an alert containing 'already booked' when the client reports a conflict", async () => {
    const client = {
      book: async () => ({ status: 409 }),
    };
    const rooms = [{ id: "boardroom", name: "Boardroom" }];

    render(
      <BookingForm
        rooms={rooms}
        bookings={[]}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-08-10T09:00" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-08-10T10:00" },
    });
    await userEvent.type(screen.getByLabelText("Your name"), "Alice Chen");
    await userEvent.click(screen.getByRole("button", { name: /book room/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/already booked/i);
  });

  it("shows a confirmation and no alert when the client reports success", async () => {
    const client = {
      book: async () => ({ status: 201 }),
    };
    const rooms = [{ id: "boardroom", name: "Boardroom" }];

    render(
      <BookingForm
        rooms={rooms}
        bookings={[]}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-08-10T09:00" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-08-10T10:00" },
    });
    await userEvent.type(screen.getByLabelText("Your name"), "Alice Chen");
    await userEvent.click(screen.getByRole("button", { name: /book room/i }));

    expect(await screen.findByRole("status")).toHaveTextContent(/booked/i);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("clears a previous alert once a later submit succeeds", async () => {
    let callCount = 0;
    const client = {
      book: async () => {
        callCount += 1;
        return { status: callCount === 1 ? 409 : 201 };
      },
    };
    const rooms = [{ id: "boardroom", name: "Boardroom" }];

    render(
      <BookingForm
        rooms={rooms}
        bookings={[]}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-08-10T09:00" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-08-10T10:00" },
    });
    await userEvent.type(screen.getByLabelText("Your name"), "Alice Chen");

    await userEvent.click(screen.getByRole("button", { name: /book room/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/already booked/i);

    await userEvent.click(screen.getByRole("button", { name: /book room/i }));
    expect(await screen.findByRole("status")).toHaveTextContent(/booked/i);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows a generic alert when the client reports an unexpected status", async () => {
    const client = {
      book: async () => ({ status: 500 }),
    };
    const rooms = [{ id: "boardroom", name: "Boardroom" }];

    render(
      <BookingForm
        rooms={rooms}
        bookings={[]}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-08-10T09:00" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-08-10T10:00" },
    });
    await userEvent.type(screen.getByLabelText("Your name"), "Alice Chen");
    await userEvent.click(screen.getByRole("button", { name: /book room/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/something went wrong/i);
  });

  it("disables the submit button while the request is in flight", async () => {
    let resolveBook: (value: { status: number }) => void = () => {};
    const client = {
      book: () =>
        new Promise<{ status: number }>((resolve) => {
          resolveBook = resolve;
        }),
    };
    const rooms = [{ id: "boardroom", name: "Boardroom" }];

    render(
      <BookingForm
        rooms={rooms}
        bookings={[]}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-08-10T09:00" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-08-10T10:00" },
    });
    await userEvent.type(screen.getByLabelText("Your name"), "Alice Chen");

    const button = screen.getByRole("button", { name: /book room/i });
    await userEvent.click(button);

    expect(button).toBeDisabled();

    resolveBook({ status: 201 });
    await screen.findByRole("status");

    expect(button).not.toBeDisabled();
  });

  it("ignores a second submit while the first request is still in flight", async () => {
    let callCount = 0;
    let resolveBook: (value: { status: number }) => void = () => {};
    const client = {
      book: () => {
        callCount += 1;
        return new Promise<{ status: number }>((resolve) => {
          resolveBook = resolve;
        });
      },
    };
    const rooms = [{ id: "boardroom", name: "Boardroom" }];

    render(
      <BookingForm
        rooms={rooms}
        bookings={[]}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-08-10T09:00" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-08-10T10:00" },
    });
    await userEvent.type(screen.getByLabelText("Your name"), "Alice Chen");

    const form = screen
      .getByRole("button", { name: /book room/i })
      .closest("form")!;

    fireEvent.submit(form);
    fireEvent.submit(form);

    resolveBook({ status: 201 });
    await screen.findByRole("status");

    expect(callCount).toBe(1);
  });

  it("ignores a rapid double-click on the submit button while the request is in flight", async () => {
    let callCount = 0;
    let resolveBook: (value: { status: number }) => void = () => {};
    const client = {
      book: () => {
        callCount += 1;
        return new Promise<{ status: number }>((resolve) => {
          resolveBook = resolve;
        });
      },
    };
    const rooms = [{ id: "boardroom", name: "Boardroom" }];

    render(
      <BookingForm
        rooms={rooms}
        bookings={[]}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-08-10T09:00" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-08-10T10:00" },
    });
    await userEvent.type(screen.getByLabelText("Your name"), "Alice Chen");

    const button = screen.getByRole("button", { name: /book room/i });
    await userEvent.dblClick(button);

    resolveBook({ status: 201 });
    await screen.findByRole("status");

    expect(callCount).toBe(1);
  });

  it("re-enables the form and shows an alert when the request rejects", async () => {
    const client = {
      book: async () => {
        throw new Error("network down");
      },
    };
    const rooms = [{ id: "boardroom", name: "Boardroom" }];

    render(
      <BookingForm
        rooms={rooms}
        bookings={[]}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-08-10T09:00" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-08-10T10:00" },
    });
    await userEvent.type(screen.getByLabelText("Your name"), "Alice Chen");

    const button = screen.getByRole("button", { name: /book room/i });
    await userEvent.click(button);

    expect(await screen.findByRole("alert")).toHaveTextContent(/something went wrong/i);
    expect(button).not.toBeDisabled();
  });

  it("does not submit and shows an alert when required fields are empty", async () => {
    let callCount = 0;
    const client = {
      book: async () => {
        callCount += 1;
        return { status: 201 };
      },
    };
    const rooms = [{ id: "boardroom", name: "Boardroom" }];

    render(
      <BookingForm
        rooms={rooms}
        bookings={[]}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    await userEvent.click(screen.getByRole("button", { name: /book room/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/fill in all fields/i);
    expect(callCount).toBe(0);
  });

  it("clears the alert as soon as the user edits the form again", async () => {
    const client = {
      book: async () => ({ status: 409 }),
    };
    const rooms = [{ id: "boardroom", name: "Boardroom" }];

    render(
      <BookingForm
        rooms={rooms}
        bookings={[]}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-08-10T09:00" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-08-10T10:00" },
    });
    await userEvent.type(screen.getByLabelText("Your name"), "Alice Chen");
    await userEvent.click(screen.getByRole("button", { name: /book room/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/already booked/i);

    await userEvent.type(screen.getByLabelText("Your name"), "!");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("sends full ISO datetime strings to the client", async () => {
    const bookCalls: unknown[] = [];
    const client = {
      book: async (input: {
        roomId: string;
        startTime: string;
        endTime: string;
        createdBy: string;
      }) => {
        bookCalls.push(input);
        return { status: 201 };
      },
    };
    const rooms = [{ id: "boardroom", name: "Boardroom" }];

    render(
      <BookingForm
        rooms={rooms}
        bookings={[]}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-08-10T09:00" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-08-10T10:00" },
    });
    await userEvent.type(screen.getByLabelText("Your name"), "Alice Chen");
    await userEvent.click(screen.getByRole("button", { name: /book room/i }));

    await screen.findByRole("status");

    expect(bookCalls).toEqual([
      {
        roomId: "boardroom",
        startTime: "2026-08-10T09:00:00.000Z",
        endTime: "2026-08-10T10:00:00.000Z",
        createdBy: "Alice Chen",
      },
    ]);
  });

  it("trims leading and trailing whitespace from the name before sending it to the client", async () => {
    const bookCalls: unknown[] = [];
    const client = {
      book: async (input: {
        roomId: string;
        startTime: string;
        endTime: string;
        createdBy: string;
      }) => {
        bookCalls.push(input);
        return { status: 201 };
      },
    };
    const rooms = [{ id: "boardroom", name: "Boardroom" }];

    render(
      <BookingForm
        rooms={rooms}
        bookings={[]}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-08-10T09:00" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-08-10T10:00" },
    });
    await userEvent.type(screen.getByLabelText("Your name"), "  Alice Chen  ");
    await userEvent.click(screen.getByRole("button", { name: /book room/i }));

    await screen.findByRole("status");

    expect(bookCalls).toEqual([
      {
        roomId: "boardroom",
        startTime: "2026-08-10T09:00:00.000Z",
        endTime: "2026-08-10T10:00:00.000Z",
        createdBy: "Alice Chen",
      },
    ]);
  });

  it("does not submit when there are no rooms to select", async () => {
    let callCount = 0;
    const client = {
      book: async () => {
        callCount += 1;
        return { status: 201 };
      },
    };

    render(
      <BookingForm
        rooms={[]}
        bookings={[]}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-08-10T09:00" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-08-10T10:00" },
    });
    await userEvent.type(screen.getByLabelText("Your name"), "Alice Chen");
    await userEvent.click(screen.getByRole("button", { name: /book room/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/fill in all fields/i);
    expect(callCount).toBe(0);
  });

  it("does not submit when no room, start, end, or name is filled in", async () => {
    let callCount = 0;
    const client = {
      book: async () => {
        callCount += 1;
        return { status: 201 };
      },
    };

    render(
      <BookingForm
        rooms={[]}
        bookings={[]}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    await userEvent.click(screen.getByRole("button", { name: /book room/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/fill in all fields/i);
    expect(callCount).toBe(0);
  });

  it("does not submit when the name field contains only whitespace", async () => {
    let callCount = 0;
    const client = {
      book: async () => {
        callCount += 1;
        return { status: 201 };
      },
    };
    const rooms = [{ id: "boardroom", name: "Boardroom" }];

    render(
      <BookingForm
        rooms={rooms}
        bookings={[]}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-08-10T09:00" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-08-10T10:00" },
    });
    await userEvent.type(screen.getByLabelText("Your name"), "   ");
    await userEvent.click(screen.getByRole("button", { name: /book room/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/fill in all fields/i);
    expect(callCount).toBe(0);
  });

  it("lists only the selected room's bookings, formatted with time and creator", async () => {
    const client = { book: async () => ({ status: 201 }) };
    const rooms = [
      { id: "boardroom", name: "Boardroom" },
      { id: "room-b", name: "Room B" },
    ];
    const bookings = [
      {
        id: "1",
        roomId: "boardroom",
        startTime: "2026-08-10T09:00:00.000Z",
        endTime: "2026-08-10T10:00:00.000Z",
        createdBy: "Alice Chen",
      },
      {
        id: "2",
        roomId: "room-b",
        startTime: "2026-08-10T11:00:00.000Z",
        endTime: "2026-08-10T12:00:00.000Z",
        createdBy: "Bob Ndlovu",
      },
    ];

    render(
      <BookingForm
        rooms={rooms}
        bookings={bookings}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    expect(screen.getByText("09:00 – 10:00")).toBeInTheDocument();
    expect(screen.getByText("Booked by Alice Chen")).toBeInTheDocument();
    expect(screen.queryByText("11:00 – 12:00")).not.toBeInTheDocument();
    expect(screen.queryByText("Booked by Bob Ndlovu")).not.toBeInTheDocument();
  });

  it("shows the empty state when the selected room has no bookings", async () => {
    const client = { book: async () => ({ status: 201 }) };
    const rooms = [
      { id: "boardroom", name: "Boardroom" },
      { id: "room-b", name: "Room B" },
    ];
    const bookings = [
      {
        id: "2",
        roomId: "room-b",
        startTime: "2026-08-10T11:00:00.000Z",
        endTime: "2026-08-10T12:00:00.000Z",
        createdBy: "Bob Ndlovu",
      },
    ];

    render(
      <BookingForm
        rooms={rooms}
        bookings={bookings}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    expect(
      screen.getByText("No bookings for this room today.")
    ).toBeInTheDocument();
  });

  it("switches the displayed bookings when a different room is selected", async () => {
    const client = { book: async () => ({ status: 201 }) };
    const rooms = [
      { id: "boardroom", name: "Boardroom" },
      { id: "room-b", name: "Room B" },
    ];
    const bookings = [
      {
        id: "1",
        roomId: "boardroom",
        startTime: "2026-08-10T09:00:00.000Z",
        endTime: "2026-08-10T10:00:00.000Z",
        createdBy: "Alice Chen",
      },
      {
        id: "2",
        roomId: "room-b",
        startTime: "2026-08-10T11:00:00.000Z",
        endTime: "2026-08-10T12:00:00.000Z",
        createdBy: "Bob Ndlovu",
      },
    ];

    render(
      <BookingForm
        rooms={rooms}
        bookings={bookings}
        day="2026-08-10T00:00:00.000Z"
        client={client}
      />
    );

    expect(screen.getByText("Booked by Alice Chen")).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText("Room"), "room-b");

    expect(screen.getByText("Booked by Bob Ndlovu")).toBeInTheDocument();
    expect(screen.queryByText("Booked by Alice Chen")).not.toBeInTheDocument();
  });
});
