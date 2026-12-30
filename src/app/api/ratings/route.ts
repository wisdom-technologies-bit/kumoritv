import { NextRequest, NextResponse } from "next/server";
import { Pool } from "@neondatabase/serverless";
import { auth } from "@/auth";
import { isSameOriginMutation } from "@/lib/api-auth";
import { consumeRateLimit } from "@/lib/api-rate-limit";
import { apiBadRequest, apiError, apiForbidden, apiInternalError, apiRateLimited, apiUnauthorized, apiUnavailable } from "@/lib/api-response";
import { boundedInteger, positiveSafeInteger, readJsonObject } from "@/lib/api-validation";

export const dynamic = "force-dynamic";
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL }) : null;
async function userId() { const session = await auth(); return session?.user?.id ?? null; }
function validId(value: string | null) { const id = Number(value); return value && Number.isSafeInteger(id) && id > 0 ? id : null; }
function unavailable() { return apiUnavailable("Database is not configured."); }

export async function GET(request: NextRequest) {
  if (!pool) return unavailable();
  const user = await userId();
  if (!user) return apiUnauthorized("Sign in to view personal ratings.");
  const rate = await consumeRateLimit(pool, "ratings:" + user, 60, 60_000);
  if (!rate.allowed) return apiRateLimited(rate.retryAfterSeconds);
  const raw = request.nextUrl.searchParams.get("anilistId");
  try {
    if (raw !== null) {
      const id = validId(raw);
      if (!id) return apiBadRequest("A valid AniList anime ID is required.");
      const result = await pool.query('SELECT "anilistId" AS "anilistId", rating, updated_at FROM anime_ratings WHERE "userId" = $1 AND "anilistId" = $2 LIMIT 1', [user, id]);
      return NextResponse.json({ item: result.rows[0] ?? null }, { headers: { "Cache-Control": "private, no-store" } });
    }
    const result = await pool.query('SELECT "anilistId" AS "anilistId", rating, updated_at FROM anime_ratings WHERE "userId" = $1 ORDER BY updated_at DESC', [user]);
    return NextResponse.json({ items: result.rows }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return apiInternalError("Could not load your ratings."); }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return apiForbidden("Request origin rejected.");
  if (!pool) return unavailable();
  const user = await userId();
  if (!user) return apiUnauthorized("Sign in to save a rating.");
  const rate = await consumeRateLimit(pool, "ratings:" + user, 60, 60_000);
  if (!rate.allowed) return apiRateLimited(rate.retryAfterSeconds);
  const body = await readJsonObject(request);
  if (!body) return apiBadRequest("Request body must be a valid JSON object.");
  const id = positiveSafeInteger(body.anilistId);
  const rating = boundedInteger(body.rating, 1, 10);
  if (id === null) return apiBadRequest("A valid AniList anime ID is required.");
  if (rating === null) return apiBadRequest("Rating must be a whole number from 1 to 10.");
  try {
    const result = await pool.query('INSERT INTO anime_ratings ("userId", "anilistId", rating) VALUES ($1, $2, $3) ON CONFLICT ("userId", "anilistId") DO UPDATE SET rating = EXCLUDED.rating, updated_at = NOW() RETURNING "anilistId" AS "anilistId", rating, updated_at', [user, id, rating]);
    return NextResponse.json({ item: result.rows[0] }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return apiInternalError("Could not save your rating."); }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginMutation(request)) return apiForbidden("Request origin rejected.");
  if (!pool) return unavailable();
  const user = await userId();
  if (!user) return apiUnauthorized("Sign in to remove a rating.");
  const rate = await consumeRateLimit(pool, "ratings:" + user, 60, 60_000);
  if (!rate.allowed) return apiRateLimited(rate.retryAfterSeconds);
  const id = validId(request.nextUrl.searchParams.get("anilistId"));
  if (!id) return apiBadRequest("A valid AniList anime ID is required.");
  try {
    const result = await pool.query('DELETE FROM anime_ratings WHERE "userId" = $1 AND "anilistId" = $2 RETURNING "anilistId" AS "anilistId"', [user, id]);
    return NextResponse.json({ success: true, removed: result.rows.length > 0 }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return apiInternalError("Could not remove your rating."); }
}
