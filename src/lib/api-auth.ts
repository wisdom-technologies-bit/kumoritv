import { NextRequest } from "next/server";
import { auth } from "@/auth";

export async function authenticatedUserId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

/**
 * Validate browser-origin metadata before any cookie-authenticated mutation.
 * Browsers send Origin on unsafe same-origin requests; Fetch Metadata provides
 * a fallback for same-origin requests where Origin is omitted. Requests with
 * neither header are rejected rather than silently treated as trusted.
 */
export function isSameOriginMutation(request: NextRequest) {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");

  if (origin) {
    try {
      if (new URL(origin).origin !== request.nextUrl.origin) return false;
    } catch {
      return false;
    }
    return fetchSite !== "cross-site";
  }

  return fetchSite === "same-origin";
}
