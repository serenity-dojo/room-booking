import Link from "next/link";

/** The header of every page but the booking page, which it links to. */
export default function SiteHeader() {
  return (
    <header className="bg-blue-950 px-8 py-5">
      <Link href="/book" className="font-serif text-2xl font-bold text-white">
        Room Booking
      </Link>
    </header>
  );
}
