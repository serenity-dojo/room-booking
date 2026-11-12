"use client";

import { useState, type FormEvent } from "react";
import { MemberIdentitySchema, type MemberIdentity } from "@/domain/booking";

interface IdentityPromptProps {
  onIdentify: (member: MemberIdentity) => void;
}

export default function IdentityPrompt({ onIdentify }: IdentityPromptProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = MemberIdentitySchema.safeParse({ name, email });
    if (parsed.success) {
      setError("");
      onIdentify(parsed.data);
    } else {
      setError(parsed.error.issues.map((issue) => issue.message).join("; "));
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h2 className="mb-8 font-serif text-3xl font-bold text-slate-900">
        Who are you?
      </h2>
      {/* noValidate: the domain schema validates, so the message is ours, not the browser's. */}
      <form className="flex flex-col gap-6" onSubmit={handleSubmit} noValidate>
        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-slate-500">
            Your name
          </span>
          <input
            type="text"
            className="rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-slate-500">
            Your email
          </span>
          <input
            type="email"
            className="rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="w-fit rounded-lg bg-cyan-500 px-8 py-4 font-semibold text-white hover:bg-cyan-600"
        >
          Continue
        </button>
      </form>
    </section>
  );
}
