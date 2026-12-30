import { NextRequest, NextResponse } from "next/server";
import { Pool } from "@neondatabase/serverless";
import { auth } from "@/auth";
import { isSameOriginMutation } from "@/lib/api-auth";
import { consumeRateLimit } from "@/lib/api-rate-limit";
import { boundedInteger, boundedNumber, positiveSafeInteger, readJsonObject } from "@/lib/api-validation";

export const dynamic = "force-dynamic";

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : null;

async function userId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

function validAnimeId(value: string | null) {
  const id = Number(value);
  return value !== null && Number.isSafeInteger(id) && id > 0 ? id : null;
}

function unavailable() {
  return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
}

export async function GET(request: NextRequest) {
  if (!pool) return unavailable();
  const user = await userId();
  const rate = await consumeRateLimit(pool, "watch-progress:" + user, 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });
  if (!user) return NextResponse.json({ error: "Sign in to sync watch progress." }, { status: 401 });
  const rate = await consumeRateLimit(pool, "watch-progress:" + user, 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });
  const rawId = request.nextUrl.searchParams.get("anilistId");

  try {
    if (rawId === null) {
      const result = await pool.query(
        'SELECT "anilistId", episode, progress_seconds AS seconds, progress_updated_at AS "updatedAt" FROM watch_progress WHERE "userId" = $1 ORDER BY progress_updated_at DESC LIMIT 100',
        [user]
      );
      return NextResponse.json({ items: result.rows }, {
        headers: { "Cache-Control": "private, no-store" }
      });
    }
    const anilistId = validAnimeId(rawId);
    if (!anilistId) return NextResponse.json({ error: "A valid AniList anime ID is required." }, { status: 400 });
    const result = await pool.query(
      'SELECT episode, progress_seconds AS seconds, progress_updated_at AS "updatedAt" FROM watch_progress WHERE "userId" = $1 AND "anilistId" = $2',
      [user, anilistId]
    );
    return NextResponse.json({ progress: result.rows[0] ?? null }, {
      headers: { "Cache-Control": "private, no-store" }
    });
  } catch {
    return NextResponse.json({ error: "Could not load synced watch progress." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!pool) return unavailable();
  const user = await userId();
  const rate = await consumeRateLimit(pool, "watch-progress:" + user, 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });
  if (!user) return NextResponse.json({ error: "Sign in to sync watch progress." }, { status: 401 });
  const rate = await consumeRateLimit(pool, "watch-progress:" + user, 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });

  const body = await readJsonObject(request);
  if (!body) return NextResponse.json({ error: "Request body must be a valid JSON object." }, { status: 400 });
  const anilistId = positiveSafeInteger(body.anilistId);
  const episode = boundedInteger(body.episode, 1, 10000);
  const seconds = boundedNumber(body.seconds, 0, 86400);
  const updatedAt = boundedInteger(body.updatedAt, 0, Number.MAX_SAFE_INTEGER);
  if (anilistId === null || episode === null || seconds === null || updatedAt === null) {
    return NextResponse.json({ error: "Invalid watch progress values." }, { status: 400 });
  }

  try {
    const result = await pool.query(
      'INSERT INTO watch_progress ("userId", "anilistId", episode, progress_seconds, progress_updated_at, updated_at) VALUES ($1, $2, $3, $4, $5, NOW()) ON CONFLICT ("userId", "anilistId") DO UPDATE SET episode = EXCLUDED.episode, progress_seconds = EXCLUDED.progress_seconds, progress_updated_at = EXCLUDED.progress_updated_at, updated_at = NOW() WHERE watch_progress.progress_updated_at <= EXCLUDED.progress_updated_at RETURNING episode, progress_seconds AS seconds, progress_updated_at AS "updatedAt"',
      [user, anilistId, episode, Math.floor(seconds), updatedAt]
    );
    if (result.rows[0]) {
      return NextResponse.json({ progress: result.rows[0] }, {
        headers: { "Cache-Control": "private, no-store" }
      });
    }
    const current = await pool.query(
      'SELECT episode, progress_seconds AS seconds, progress_updated_at AS "updatedAt" FROM watch_progress WHERE "userId" = $1 AND "anilistId" = $2',
      [user, anilistId]
    );
    return NextResponse.json({ progress: current.rows[0] ?? null }, {
      headers: { "Cache-Control": "private, no-store" }
    });
  } catch {
    return NextResponse.json({ error: "Could not sync watch progress." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!pool) return unavailable();
  const user = await userId();
  const rate = await consumeRateLimit(pool, "watch-progress:" + user, 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });
  if (!user) return NextResponse.json({ error: "Sign in to sync watch progress." }, { status: 401 });
  const rate = await consumeRateLimit(pool, "watch-progress:" + user, 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });
  const rawId = request.nextUrl.searchParams.get("anilistId");
  const anilistId = rawId === null ? null : validAnimeId(rawId);
  if (rawId !== null && !anilistId) return NextResponse.json({ error: "A valid AniList anime ID is required." }, { status: 400 });

  try {
    if (anilistId) {
      await pool.query('DELETE FROM watch_progress WHERE "userId" = $1 AND "anilistId" = $2', [user, anilistId]);
    } else {
      await pool.query('DELETE FROM watch_progress WHERE "userId" = $1', [user]);
    }
    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not clear synced watch progress." }, { status: 500 });
  }
}
