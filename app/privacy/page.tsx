import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy policy – Room Booking",
  description: "What Room Booking does with your Google account's details.",
};

// Keep this true: update it whenever the app stores, shows or shares anything
// new about a member. Google's sign-in screen links to it.
const SECTIONS = [
  {
    heading: "What this app is",
    paragraphs: [
      "Room Booking lets people book meeting rooms. It is the example app of a programming course, so please don't use it for anything confidential.",
    ],
  },
  {
    heading: "What we get from Google",
    paragraphs: [
      "When you sign in, Google gives us your name, your email address, whether that address is verified, your profile picture and an identifier for your account. We never see your password, and we can't see your mail, calendar, contacts or files.",
      "We use your email address to know which bookings are yours, and your name to show who made a booking. We don't use your picture.",
    ],
  },
  {
    heading: "What we store",
    paragraphs: [
      "For each booking, our database holds the room, the start and end times, your name and your email address.",
      "Cookies in your browser keep you signed in. They are encrypted, and hold your name, email address and the address of your picture, along with your browser's type and internet address when you signed in. Signing out removes them. Otherwise they expire 30 days after your last visit.",
    ],
  },
  {
    heading: "Who can see it",
    paragraphs: [
      "Anyone who signs in, with any Google account, can see the room, times and name on every booking. They can't see your email address.",
      "The people who run this app can see everything in the database. The companies that host the app and its database process this information for us, and may keep technical logs of visits. We don't sell your information, show advertising or use tracking tools.",
    ],
  },
  {
    heading: "How long we keep it",
    paragraphs: [
      "Cancelling a booking deletes it from the app's database. Bookings that have started can't be cancelled, and stay there until we delete them. Our database host may keep backups for a limited time.",
    ],
  },
  {
    heading: "Your choices",
    paragraphs: [
      "To have your bookings deleted, or to ask a question, write to the support address that Google shows for this app when you sign in. You can also remove the app's access at any time in your Google account, under third-party connections.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="flex min-h-full flex-col bg-slate-100">
      <header className="bg-blue-950 px-8 py-5">
        <Link href="/book" className="font-serif text-2xl font-bold text-white">
          Room Booking
        </Link>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-8 py-10">
        <h1 className="mb-2 font-serif text-3xl font-bold text-slate-900">
          Privacy policy
        </h1>
        <p className="mb-8 text-sm text-slate-500">
          Last updated 17 December 2026
        </p>
        {SECTIONS.map(({ heading, paragraphs }) => (
          <section key={heading} className="mb-8">
            <h2 className="mb-2 text-xl font-semibold text-slate-900">
              {heading}
            </h2>
            {paragraphs.map((paragraph) => (
              <p key={paragraph} className="mb-3 text-slate-700">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </main>
    </div>
  );
}
