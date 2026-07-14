import Link from "next/link";

export default function Nav() {
  return (
    <header className="border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-10">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-2 text-lg font-semibold text-slate-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
            R
          </span>
          RoomBook
        </Link>
        <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
          <Link href="/" className="transition hover:text-brand-600">
            Rooms
          </Link>
          <Link href="/book" className="transition hover:text-brand-600">
            Book a Room
          </Link>
          <Link href="/bookings" className="transition hover:text-brand-600">
            My Bookings
          </Link>
        </nav>
      </div>
    </header>
  );
}
