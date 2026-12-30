import { NextRequest, NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { Pool } from "@neondatabase/serverless";
import { auth } from "@/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : null;

async function getCurrentSessionToken() {
  const cookieStore = await cookies();
  return cookieStore.get("__Secure-authjs.session-token")?.value
    ?? cookieStore.get("authjs.session-token")?.value
    ?? cookieStore.get("__Secure-next-auth.session-token")?.value
    ?? cookieStore.get("next-auth.session-token")?.value
    ?? null;
}

async function authorizedUser() {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function GET() {
  const userId = await authorizedUser();
  if (!userId) return NextResponse.json({ error: "Sign in to manage sessions." }, { status: 401 });
  if (!pool) return NextResponse.json({
    sessions: [],
    databaseSessions: false,
    message: "Persistent session management requires Neon database-backed authentication."
  }, { headers: { "Cache-Control": "private, no-store" } });

  try {
    const token = await getCurrentSessionToken();
    const result = await pool.query(
      'SELECT id, expires, ("sessionToken" = $2) AS current FROM sessions WHERE "userId" = $1 AND expires > NOW() ORDER BY ("sessionToken" = $2) DESC, expires DESC',
      [userId, token]
    );
    return NextResponse.json({
      sessions: result.rows.map((row) => ({
        id: String(row.id),
        expires: new Date(row.expires).toISOString(),
        current: row.current === true
      })),
      databaseSessions: true
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not load active sessions. Check the Neon sessions table." }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  const userId = await authorizedUser();
  if (!userId) return NextResponse.json({ error: "Sign in to manage sessions." }, { status: 401 });

  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
    } catch {
      return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
    }
  }

  if (!pool) return NextResponse.json({ error: "Persistent session management requires Neon." }, { status: 503 });
  let body: { sessionId?: unknown; others?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    if (body.others === true) {
      const token = await getCurrentSessionToken();
      if (!token) return NextResponse.json({ error: "Current session could not be identified. No sessions were changed." }, { status: 409 });
      const result = await pool.query(
        'DELETE FROM sessions WHERE "userId" = $1 AND "sessionToken" <> $2',
        [userId, token]
      );
      return NextResponse.json({ revoked: result.rowCount ?? 0 }, { headers: { "Cache-Control": "private, no-store" } });
    }
    if (typeof body.sessionId !== "string" || body.sessionId.length < 1 || body.sessionId.length > 200) {
      return NextResponse.json({ error: "Choose a valid session." }, { status: 400 });
    }
    const token = await getCurrentSessionToken();
    const result = await pool.query(
      'DELETE FROM sessions WHERE id = $1 AND "userId" = $2 AND "sessionToken" <> $3',
      [body.sessionId, userId, token]
    );
    if (!result.rowCount) return NextResponse.json({ error: "That session could not be revoked. The current session is protected." }, { status: 404 });
    return NextResponse.json({ revoked: result.rowCount }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not revoke the selected session." }, { status: 503 });
  }
}
