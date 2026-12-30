import { NextRequest, NextResponse } from "next/server";
import { Pool } from "@neondatabase/serverless";
import { auth } from "@/auth";
import { isSameOriginMutation } from "@/lib/api-auth";
import { consumeRateLimit } from "@/lib/api-rate-limit";
import { apiBadRequest, apiError, apiForbidden, apiInternalError, apiRateLimited, apiUnauthorized, apiUnavailable } from "@/lib/api-response";
import { positiveSafeInteger, readJsonObject } from "@/lib/api-validation";

export const dynamic = "force-dynamic";
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL }) : null;

async function userId() { const session = await auth(); return session?.user?.id ?? null; }
function unavailable() { return apiUnavailable("Database is not configured."); }
function validId(value: string | null) { const id = Number(value); return value && Number.isSafeInteger(id) && id > 0 ? id : null; }

export async function GET(request: NextRequest) {
  if (!pool) return unavailable();
  const user = await userId();
  if (!user) return apiUnauthorized("Sign in to view favourites.");
  const rate = await consumeRateLimit(pool, "favourites:" + user, 60, 60_000);
  if (!rate.allowed) return apiRateLimited(rate.retryAfterSeconds);
  const raw = request.nextUrl.searchParams.get("anilistId");
  try {
    if (raw !== null) {
      const id = validId(raw);
      if (!id) return apiBadRequest("A valid AniList anime ID is required.");
      const result = await pool.query('SELECT "anilistId" AS "anilistId", created_at FROM favorite_anime WHERE "userId" = $1 AND "anilistId" = $2 LIMIT 1', [user, id]);
      return NextResponse.json({ item: result.rows[0] ?? null }, { headers: { "Cache-Control": "private, no-store" } });
    }
    const result = await pool.query('SELECT "anilistId" AS "anilistId", created_at FROM favorite_anime WHERE "userId" = $1 ORDER BY created_at DESC', [user]);
    return NextResponse.json({ items: result.rows }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return apiInternalError("Could not load favourites."); }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return apiForbidden("Request origin rejected.");
  if (!pool) return unavailable();
  const user = await userId();
  if (!user) return apiUnauthorized("Sign in to save favourites.");
  const rate = await consumeRateLimit(pool, "favourites:" + user, 60, 60_000);
  if (!rate.allowed) return apiRateLimited(rate.retryAfterSeconds);
  const body = await readJsonObject(request);
  if (!body) return apiBadRequest("Request body must be a valid JSON object.");
  const id = positiveSafeInteger(body.anilistId);
  if (id === null) return apiBadRequest("A valid AniList anime ID is required.");
  try {
    const result = await pool.query('INSERT INTO favorite_anime ("userId", "anilistId") VALUES ($1, $2) ON CONFLICT ("userId", "anilistId") DO NOTHING RETURNING "anilistId" AS "anilistId", created_at', [user, id]);
    return NextResponse.json({ item: result.rows[0] ?? { anilistId: id }, saved: result.rows.length > 0 }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return apiInternalError("Could not save this favourite."); }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginMutation(request)) return apiForbidden("Request origin rejected.");
  if (!pool) return unavailable();
  const user = await userId();
  if (!user) return apiUnauthorized("Sign in to update favourites.");
  const rate = await consumeRateLimit(pool, "favourites:" + user, 60, 60_000);
  if (!rate.allowed) return apiRateLimited(rate.retryAfterSeconds);
  const id = validId(request.nextUrl.searchParams.get("anilistId"));
  if (!id) return apiBadRequest("A valid AniList anime ID is required.");
  try {
    const result = await pool.query('DELETE FROM favorite_anime WHERE "userId" = $1 AND "anilistId" = $2 RETURNING "anilistId" AS "anilistId"', [user, id]);
    return NextResponse.json({ success: true, removed: result.rows.length > 0 }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return apiInternalError("Could not remove this favourite."); }
}
