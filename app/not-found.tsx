import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "./SiteHeader";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-slate-100">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-8 py-10">
        <h1 className="mb-4 font-serif text-3xl font-bold text-slate-900">
          Page not found
        </h1>
        <p className="mb-6 text-slate-700">There is nothing at this address.</p>
        <Link href="/book" className="font-semibold text-cyan-600 hover:underline">
          Go to the booking page
        </Link>
      </main>
    </div>
  );
}
