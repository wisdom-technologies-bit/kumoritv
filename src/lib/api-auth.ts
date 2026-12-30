import { NextRequest } from "next/server";
import { auth } from "@/auth";

export async function authenticatedUserId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

/** Reject cross-origin browser mutations while allowing non-browser clients without Origin. */
export function isSameOriginMutation(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).origin !== request.nextUrl.origin) return false;
    } catch {
      return false;
    }
  }
  return request.headers.get("sec-fetch-site") !== "cross-site";
}
