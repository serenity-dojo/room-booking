import { Suspense } from "react";
import BookingForm from "./BookingForm";

export default function BookPage() {
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Book a Room</h1>
        <p className="mt-2 text-slate-600">Pick a room, choose a time, and you&apos;re booked.</p>
      </div>

      <Suspense fallback={null}>
        <BookingForm />
      </Suspense>
    </div>
  );
}
