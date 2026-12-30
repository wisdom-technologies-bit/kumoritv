import { NextRequest, NextResponse } from "next/server";
import { Pool } from "@neondatabase/serverless";
import { auth } from "@/auth";
import { isSameOriginMutation } from "@/lib/api-auth";
import { consumeRateLimit } from "@/lib/api-rate-limit";
import { enumValue, positiveSafeInteger, readJsonObject } from "@/lib/api-validation";

export const dynamic = "force-dynamic";

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : null;

const STATUSES = ["CURRENT", "COMPLETED", "PLANNING", "PAUSED", "DROPPED"] as const;
type WatchStatus = (typeof STATUSES)[number];

function unavailable() {
  return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
}

async function currentUser() {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function GET(request: NextRequest) {
  if (!pool) return unavailable();
  const userId = await currentUser();
  const rate = await consumeRateLimit(pool, "watchlist:" + userId, 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });
  if (!userId) return NextResponse.json({ error: "Sign in to view your watchlist." }, { status: 401 });

  const rawAnimeId = request.nextUrl.searchParams.get("anilistId");
  if (rawAnimeId !== null) {
    const animeId = Number(rawAnimeId);
    if (!Number.isSafeInteger(animeId) || animeId < 1) {
      return NextResponse.json({ error: "A valid AniList anime ID is required." }, { status: 400 });
    }
    try {
      const result = await pool.query(
        'SELECT "anilistId" AS "anilistId", status, created_at FROM watchlist WHERE "userId" = $1 AND "anilistId" = $2 LIMIT 1',
        [userId, animeId]
      );
      return NextResponse.json({ item: result.rows[0] ?? null }, { headers: { "Cache-Control": "private, no-store" } });
    } catch {
      return NextResponse.json({ error: "Could not check this title in your watchlist." }, { status: 500 });
    }
  }

  const status = request.nextUrl.searchParams.get("status");
  if (status && !STATUSES.includes(status as WatchStatus)) {
    return NextResponse.json({ error: "Invalid watchlist status." }, { status: 400 });
  }

  try {
    const result = status
      ? await pool.query(
          'SELECT "anilistId" AS "anilistId", status, created_at FROM watchlist WHERE "userId" = $1 AND status = $2 ORDER BY created_at DESC',
          [userId, status]
        )
      : await pool.query(
          'SELECT "anilistId" AS "anilistId", status, created_at FROM watchlist WHERE "userId" = $1 ORDER BY created_at DESC',
          [userId]
        );
    return NextResponse.json({ items: result.rows }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not load your watchlist." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!pool) return unavailable();
  const userId = await currentUser();
  const rate = await consumeRateLimit(pool, "watchlist:" + userId, 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });
  if (!userId) return NextResponse.json({ error: "Sign in to update your watchlist." }, { status: 401 });

  const body = await readJsonObject(request);
  if (!body) return NextResponse.json({ error: "Request body must be a valid JSON object." }, { status: 400 });
  const anilistId = positiveSafeInteger(body.anilistId);
  const status = body.status === undefined ? "PLANNING" : enumValue(body.status, STATUSES);
  if (anilistId === null) return NextResponse.json({ error: "A valid AniList anime ID is required." }, { status: 400 });
  if (status === null) return NextResponse.json({ error: "Invalid watchlist status." }, { status: 400 });

  try {
    const result = await pool.query(
      'INSERT INTO watchlist ("userId", "anilistId", status) VALUES ($1, $2, $3) ON CONFLICT ("userId", "anilistId") DO UPDATE SET status = EXCLUDED.status RETURNING "anilistId" AS "anilistId", status, created_at',
      [userId, anilistId, status]
    );
    return NextResponse.json({ item: result.rows[0] }, { status: 200, headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not save this anime to your watchlist." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!pool) return unavailable();
  const userId = await currentUser();
  const rate = await consumeRateLimit(pool, "watchlist:" + userId, 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });
  if (!userId) return NextResponse.json({ error: "Sign in to update your watchlist." }, { status: 401 });

  const rawId = request.nextUrl.searchParams.get("anilistId");
  const anilistId = Number(rawId);
  if (!rawId || !Number.isSafeInteger(anilistId) || anilistId < 1) {
    return NextResponse.json({ error: "A valid AniList anime ID is required." }, { status: 400 });
  }

  try {
    const result = await pool.query(
      'DELETE FROM watchlist WHERE "userId" = $1 AND "anilistId" = $2 RETURNING "anilistId" AS "anilistId"',
      [userId, anilistId]
    );
    return NextResponse.json(
      { success: true, removed: result.rows.length > 0 },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return NextResponse.json({ error: "Could not remove this anime from your watchlist." }, { status: 500 });
  }
}
