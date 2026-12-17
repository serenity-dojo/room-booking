"use client";

import Link from "next/link";
import { useState } from "react";

interface SignInPromptProps {
  /** Starts the sign-in; rejects if it could not be started. */
  onSignIn: () => Promise<void>;
  /** Why the last attempt failed, if it did. */
  failure?: string;
}

export default function SignInPrompt({
  onSignIn,
  failure = "",
}: SignInPromptProps) {
  const [error, setError] = useState(failure);
  const [isStarting, setIsStarting] = useState(false);

  async function handleSignIn() {
    setError("");
    setIsStarting(true);
    try {
      await onSignIn();
    } catch {
      setError("Could not start the sign-in. Please try again.");
    } finally {
      setIsStarting(false);
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h2 className="mb-4 font-serif text-3xl font-bold text-slate-900">
        Sign in
      </h2>
      <p className="mb-8 text-slate-500">
        Sign in to see the rooms&apos; schedules and make bookings.
      </p>
      {error && (
        <p role="alert" className="mb-6 text-sm text-red-600">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={handleSignIn}
        disabled={isStarting}
        className="w-fit rounded-lg bg-cyan-500 px-8 py-4 font-semibold text-white hover:bg-cyan-600 disabled:opacity-50"
      >
        Sign in with Google
      </button>
      <p className="mt-6 text-sm text-slate-500">
        <Link href="/privacy" className="underline hover:text-slate-700">
          Privacy policy
        </Link>
      </p>
    </section>
  );
}
