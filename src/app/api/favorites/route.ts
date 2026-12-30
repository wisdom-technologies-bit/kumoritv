import { NextRequest, NextResponse } from "next/server";
import { Pool } from "@neondatabase/serverless";
import { auth } from "@/auth";
import { isSameOriginMutation } from "@/lib/api-auth";
import { consumeRateLimit } from "@/lib/api-rate-limit";
import { positiveSafeInteger, readJsonObject } from "@/lib/api-validation";

export const dynamic = "force-dynamic";
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL }) : null;

async function userId() { const session = await auth(); return session?.user?.id ?? null; }
function unavailable() { return NextResponse.json({ error: "Database is not configured." }, { status: 503 }); }
function validId(value: string | null) { const id = Number(value); return value && Number.isSafeInteger(id) && id > 0 ? id : null; }

export async function GET(request: NextRequest) {
  if (!pool) return unavailable();
  const user = await userId();
  const rate = await consumeRateLimit(pool, "favourites:" + user, 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });
  if (!user) return NextResponse.json({ error: "Sign in to view favourites." }, { status: 401 });
  const raw = request.nextUrl.searchParams.get("anilistId");
  try {
    if (raw !== null) {
      const id = validId(raw);
      if (!id) return NextResponse.json({ error: "A valid AniList anime ID is required." }, { status: 400 });
      const result = await pool.query('SELECT "anilistId" AS "anilistId", created_at FROM favorite_anime WHERE "userId" = $1 AND "anilistId" = $2 LIMIT 1', [user, id]);
      return NextResponse.json({ item: result.rows[0] ?? null }, { headers: { "Cache-Control": "private, no-store" } });
    }
    const result = await pool.query('SELECT "anilistId" AS "anilistId", created_at FROM favorite_anime WHERE "userId" = $1 ORDER BY created_at DESC', [user]);
    return NextResponse.json({ items: result.rows }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return NextResponse.json({ error: "Could not load favourites." }, { status: 500 }); }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!pool) return unavailable();
  const user = await userId();
  const rate = await consumeRateLimit(pool, "favourites:" + user, 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });
  if (!user) return NextResponse.json({ error: "Sign in to save favourites." }, { status: 401 });
  const body = await readJsonObject(request);
  if (!body) return NextResponse.json({ error: "Request body must be a valid JSON object." }, { status: 400 });
  const id = positiveSafeInteger(body.anilistId);
  if (id === null) return NextResponse.json({ error: "A valid AniList anime ID is required." }, { status: 400 });
  try {
    const result = await pool.query('INSERT INTO favorite_anime ("userId", "anilistId") VALUES ($1, $2) ON CONFLICT ("userId", "anilistId") DO NOTHING RETURNING "anilistId" AS "anilistId", created_at', [user, id]);
    return NextResponse.json({ item: result.rows[0] ?? { anilistId: id }, saved: result.rows.length > 0 }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return NextResponse.json({ error: "Could not save this favourite." }, { status: 500 }); }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!pool) return unavailable();
  const user = await userId();
  const rate = await consumeRateLimit(pool, "favourites:" + user, 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });
  if (!user) return NextResponse.json({ error: "Sign in to update favourites." }, { status: 401 });
  const id = validId(request.nextUrl.searchParams.get("anilistId"));
  if (!id) return NextResponse.json({ error: "A valid AniList anime ID is required." }, { status: 400 });
  try {
    const result = await pool.query('DELETE FROM favorite_anime WHERE "userId" = $1 AND "anilistId" = $2 RETURNING "anilistId" AS "anilistId"', [user, id]);
    return NextResponse.json({ success: true, removed: result.rows.length > 0 }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return NextResponse.json({ error: "Could not remove this favourite." }, { status: 500 }); }
}
