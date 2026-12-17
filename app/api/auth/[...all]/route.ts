import { getAuth } from "@/lib/auth";

// Better Auth's own endpoints: starting a Google sign-in, Google's callback,
// reading the session and signing out.
function handle(request: Request) {
  return getAuth().handler(request);
}

export { handle as GET, handle as POST };
