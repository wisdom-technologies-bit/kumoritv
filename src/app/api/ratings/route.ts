import { NextRequest, NextResponse } from "next/server";
import { Pool } from "@neondatabase/serverless";
import { auth } from "@/auth";
import { isSameOriginMutation } from "@/lib/api-auth";
import { consumeRateLimit } from "@/lib/api-rate-limit";
import { boundedInteger, positiveSafeInteger, readJsonObject } from "@/lib/api-validation";

export const dynamic = "force-dynamic";
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL }) : null;
async function userId() { const session = await auth(); return session?.user?.id ?? null; }
function validId(value: string | null) { const id = Number(value); return value && Number.isSafeInteger(id) && id > 0 ? id : null; }
function unavailable() { return NextResponse.json({ error: "Database is not configured." }, { status: 503 }); }

export async function GET(request: NextRequest) {
  if (!pool) return unavailable();
  const user = await userId();
  const rate = await consumeRateLimit(pool, "ratings:" + user, 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });
  if (!user) return NextResponse.json({ error: "Sign in to view personal ratings." }, { status: 401 });
  const raw = request.nextUrl.searchParams.get("anilistId");
  try {
    if (raw !== null) {
      const id = validId(raw);
      if (!id) return NextResponse.json({ error: "A valid AniList anime ID is required." }, { status: 400 });
      const result = await pool.query('SELECT "anilistId" AS "anilistId", rating, updated_at FROM anime_ratings WHERE "userId" = $1 AND "anilistId" = $2 LIMIT 1', [user, id]);
      return NextResponse.json({ item: result.rows[0] ?? null }, { headers: { "Cache-Control": "private, no-store" } });
    }
    const result = await pool.query('SELECT "anilistId" AS "anilistId", rating, updated_at FROM anime_ratings WHERE "userId" = $1 ORDER BY updated_at DESC', [user]);
    return NextResponse.json({ items: result.rows }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return NextResponse.json({ error: "Could not load your ratings." }, { status: 500 }); }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!pool) return unavailable();
  const user = await userId();
  const rate = await consumeRateLimit(pool, "ratings:" + user, 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });
  if (!user) return NextResponse.json({ error: "Sign in to save a rating." }, { status: 401 });
  const body = await readJsonObject(request);
  if (!body) return NextResponse.json({ error: "Request body must be a valid JSON object." }, { status: 400 });
  const id = positiveSafeInteger(body.anilistId);
  const rating = boundedInteger(body.rating, 1, 10);
  if (id === null) return NextResponse.json({ error: "A valid AniList anime ID is required." }, { status: 400 });
  if (rating === null) return NextResponse.json({ error: "Rating must be a whole number from 1 to 10." }, { status: 400 });
  try {
    const result = await pool.query('INSERT INTO anime_ratings ("userId", "anilistId", rating) VALUES ($1, $2, $3) ON CONFLICT ("userId", "anilistId") DO UPDATE SET rating = EXCLUDED.rating, updated_at = NOW() RETURNING "anilistId" AS "anilistId", rating, updated_at', [user, id, rating]);
    return NextResponse.json({ item: result.rows[0] }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return NextResponse.json({ error: "Could not save your rating." }, { status: 500 }); }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!pool) return unavailable();
  const user = await userId();
  const rate = await consumeRateLimit(pool, "ratings:" + user, 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });
  if (!user) return NextResponse.json({ error: "Sign in to remove a rating." }, { status: 401 });
  const id = validId(request.nextUrl.searchParams.get("anilistId"));
  if (!id) return NextResponse.json({ error: "A valid AniList anime ID is required." }, { status: 400 });
  try {
    const result = await pool.query('DELETE FROM anime_ratings WHERE "userId" = $1 AND "anilistId" = $2 RETURNING "anilistId" AS "anilistId"', [user, id]);
    return NextResponse.json({ success: true, removed: result.rows.length > 0 }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return NextResponse.json({ error: "Could not remove your rating." }, { status: 500 }); }
}
