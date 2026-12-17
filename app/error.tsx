"use client";

import SiteHeader from "./SiteHeader";

interface ErrorPageProps {
  error: unknown;
  /** Renders the page that failed again. */
  retry: () => void;
}

/** Shown when a page fails unexpectedly. It never shows the error itself. */
export default function ErrorPage({ retry }: ErrorPageProps) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-slate-100">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-8 py-10">
        <p role="alert" className="mb-6 text-lg text-slate-900">
          Something went wrong on this page. Please try again.
        </p>
        <button
          type="button"
          onClick={() => retry()}
          className="w-fit rounded-lg bg-cyan-500 px-8 py-4 font-semibold text-white hover:bg-cyan-600"
        >
          Try again
        </button>
      </main>
    </div>
  );
}
