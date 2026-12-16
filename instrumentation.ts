// Next.js calls this once as a server starts, before it handles any request:
// a missing or invalid setting stops it here, not at somebody's first booking.
// Next.js also compiles this file for the Edge runtime, which cannot exit the
// process, so the Node.js part is imported only where it can run.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { checkSettings } = await import("./instrumentation-node");
    checkSettings();
  }
}
