import { NextRequest, NextResponse } from "next/server";
import { Pool } from "@neondatabase/serverless";
import { auth } from "@/auth";
import { isSameOriginMutation } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL }) : null;
const STATUSES = ["CURRENT", "COMPLETED", "PLANNING", "PAUSED", "DROPPED"] as const;
type Status = (typeof STATUSES)[number];

type AniListResult = { data?: { SaveMediaListEntry?: { id: number; status: string } | null }; errors?: { message?: string }[] };

async function saveEntry(token: string, mediaId: number, status: Status) {
  const response = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({
      query: "mutation($mediaId:Int!,$status:MediaListStatus!){SaveMediaListEntry(mediaId:$mediaId,status:$status){id status}}",
      variables: { mediaId, status }
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(12000)
  });
  const payload = await response.json() as AniListResult;
  if (!response.ok || payload.errors?.length || !payload.data?.SaveMediaListEntry) {
    throw new Error(payload.errors?.[0]?.message || `AniList rejected anime ${mediaId}.`);
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!pool) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Sign in to synchronize your library." }, { status: 401 });

  try {
    const account = await pool.query(
      'SELECT access_token, expires_at FROM accounts WHERE "userId" = $1 AND provider = $2 LIMIT 1',
      [userId, "anilist"]
    );
    const token = account.rows[0]?.access_token as string | null | undefined;
    const expiresAt = Number(account.rows[0]?.expires_at || 0);
    if (!token) return NextResponse.json({ error: "Connect an AniList account by signing in with AniList before synchronizing." }, { status: 409 });
    if (expiresAt && expiresAt * 1000 <= Date.now()) {
      return NextResponse.json({ error: "Your AniList connection has expired. Sign in with AniList again to reconnect it." }, { status: 409 });
    }

    const local = await pool.query(
      'SELECT "anilistId", status FROM watchlist WHERE "userId" = $1 ORDER BY created_at ASC LIMIT 500',
      [userId]
    );
    let synced = 0;
    const failures: { anilistId: number; error: string }[] = [];
    for (const row of local.rows) {
      const id = Number(row.anilistId);
      const status = String(row.status) as Status;
      if (!Number.isSafeInteger(id) || id < 1 || !STATUSES.includes(status)) continue;
      try {
        await saveEntry(token, id, status);
        synced += 1;
      } catch (error) {
        failures.push({ anilistId: id, error: error instanceof Error ? error.message : "AniList sync failed." });
      }
    }
    return NextResponse.json({
      success: failures.length === 0,
      synced,
      failed: failures.length,
      failures: failures.slice(0, 20),
      message: failures.length ? "Some entries could not be synchronized. Your KumoriTV library was not changed." : "Your watchlist was synchronized with AniList."
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not synchronize your AniList library right now." }, { status: 502 });
  }
}
