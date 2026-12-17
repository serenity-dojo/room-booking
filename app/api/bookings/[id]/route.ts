import { NextResponse } from "next/server";
import {
  BookingAlreadyStartedError,
  BookingNotFoundError,
  BookingNotOwnedError,
  BookingOverlapError,
  BookingRuleViolationError,
  ChangeBookingTimeRequestSchema,
  cancelBooking,
  changeBookingTime,
} from "@/domain/booking";
import { getBookingRepository } from "@/db/booking-repository";
import { notSignedInResponse, readSignedInMember } from "@/lib/signed-in-member";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const member = await readSignedInMember(request);
  if (!member) return notSignedInResponse();

  const { id } = await params;

  try {
    await cancelBooking(await getBookingRepository(), id, member.email);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof BookingNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof BookingNotOwnedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof BookingAlreadyStartedError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const member = await readSignedInMember(request);
  if (!member) return notSignedInResponse();

  const { id } = await params;

  const body: unknown = await request.json().catch(() => undefined);
  if (body === undefined) {
    return NextResponse.json(
      { error: "Request body must be valid JSON" },
      { status: 400 }
    );
  }

  const parsed = ChangeBookingTimeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request to change a booking's time", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const updated = await changeBookingTime(
      await getBookingRepository(),
      id,
      parsed.data,
      member.email
    );
    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    if (error instanceof BookingNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof BookingNotOwnedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof BookingOverlapError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof BookingRuleViolationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
