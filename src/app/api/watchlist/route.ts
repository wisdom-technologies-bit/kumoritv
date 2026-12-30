import { NextRequest, NextResponse } from "next/server";
import { Pool } from "@neondatabase/serverless";
import { auth } from "@/auth";
import { isSameOriginMutation } from "@/lib/api-auth";
import { consumeRateLimit } from "@/lib/api-rate-limit";
import { apiBadRequest, apiError, apiForbidden, apiInternalError, apiRateLimited, apiUnauthorized, apiUnavailable } from "@/lib/api-response";
import { enumValue, positiveSafeInteger, readJsonObject } from "@/lib/api-validation";

export const dynamic = "force-dynamic";

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : null;

const STATUSES = ["CURRENT", "COMPLETED", "PLANNING", "PAUSED", "DROPPED"] as const;
type WatchStatus = (typeof STATUSES)[number];

function unavailable() {
  return apiUnavailable("Database is not configured.");
}

async function currentUser() {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function GET(request: NextRequest) {
  if (!pool) return unavailable();
  const userId = await currentUser();
  if (!userId) return apiUnauthorized("Sign in to view your watchlist.");
  const rate = await consumeRateLimit(pool, "watchlist:" + userId, 60, 60_000);
  if (!rate.allowed) return apiRateLimited(rate.retryAfterSeconds);

  const rawAnimeId = request.nextUrl.searchParams.get("anilistId");
  if (rawAnimeId !== null) {
    const animeId = Number(rawAnimeId);
    if (!Number.isSafeInteger(animeId) || animeId < 1) {
      return apiBadRequest("A valid AniList anime ID is required.");
    }
    try {
      const result = await pool.query(
        'SELECT "anilistId" AS "anilistId", status, created_at FROM watchlist WHERE "userId" = $1 AND "anilistId" = $2 LIMIT 1',
        [userId, animeId]
      );
      return NextResponse.json({ item: result.rows[0] ?? null }, { headers: { "Cache-Control": "private, no-store" } });
    } catch {
      return apiInternalError("Could not check this title in your watchlist.");
    }
  }

  const status = request.nextUrl.searchParams.get("status");
  if (status && !STATUSES.includes(status as WatchStatus)) {
    return apiBadRequest("Invalid watchlist status.");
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
    return apiInternalError("Could not load your watchlist.");
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return apiForbidden("Request origin rejected.");
  if (!pool) return unavailable();
  const userId = await currentUser();
  if (!userId) return apiUnauthorized("Sign in to update your watchlist.");
  const rate = await consumeRateLimit(pool, "watchlist:" + userId, 60, 60_000);
  if (!rate.allowed) return apiRateLimited(rate.retryAfterSeconds);

  const body = await readJsonObject(request);
  if (!body) return apiBadRequest("Request body must be a valid JSON object.");
  const anilistId = positiveSafeInteger(body.anilistId);
  const status = body.status === undefined ? "PLANNING" : enumValue(body.status, STATUSES);
  if (anilistId === null) return apiBadRequest("A valid AniList anime ID is required.");
  if (status === null) return apiBadRequest("Invalid watchlist status.");

  try {
    const result = await pool.query(
      'INSERT INTO watchlist ("userId", "anilistId", status) VALUES ($1, $2, $3) ON CONFLICT ("userId", "anilistId") DO UPDATE SET status = EXCLUDED.status RETURNING "anilistId" AS "anilistId", status, created_at',
      [userId, anilistId, status]
    );
    return NextResponse.json({ item: result.rows[0] }, { status: 200, headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return apiInternalError("Could not save this anime to your watchlist.");
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginMutation(request)) return apiForbidden("Request origin rejected.");
  if (!pool) return unavailable();
  const userId = await currentUser();
  if (!userId) return apiUnauthorized("Sign in to update your watchlist.");
  const rate = await consumeRateLimit(pool, "watchlist:" + userId, 60, 60_000);
  if (!rate.allowed) return apiRateLimited(rate.retryAfterSeconds);

  const rawId = request.nextUrl.searchParams.get("anilistId");
  const anilistId = Number(rawId);
  if (!rawId || !Number.isSafeInteger(anilistId) || anilistId < 1) {
    return apiBadRequest("A valid AniList anime ID is required.");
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
    return apiInternalError("Could not remove this anime from your watchlist.");
  }
}
