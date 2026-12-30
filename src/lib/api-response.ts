import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR";

/** Keep the existing string-valued error field for client compatibility. */
export function apiError(message: string, status: number, code: ApiErrorCode, headers?: HeadersInit) {
  return NextResponse.json(
    { error: message, code },
    { status, headers: { "Cache-Control": "no-store", ...Object.fromEntries(new Headers(headers).entries()) } }
  );
}

export function apiBadRequest(message: string) { return apiError(message, 400, "BAD_REQUEST"); }
export function apiUnauthorized(message = "Authentication is required.") { return apiError(message, 401, "UNAUTHORIZED"); }
export function apiForbidden(message = "Request is not allowed.") { return apiError(message, 403, "FORBIDDEN"); }
export function apiUnavailable(message = "The service is temporarily unavailable.") { return apiError(message, 503, "SERVICE_UNAVAILABLE"); }
export function apiInternalError(message = "An unexpected error occurred.") { return apiError(message, 500, "INTERNAL_ERROR"); }
export function apiRateLimited(retryAfterSeconds: number) {
  return apiError("Too many requests. Please try again shortly.", 429, "RATE_LIMITED", { "Retry-After": String(retryAfterSeconds) });
}