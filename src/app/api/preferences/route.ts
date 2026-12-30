import { NextResponse } from "next/server";
import { Pool } from "@neondatabase/serverless";
import { auth } from "@/auth";

export const dynamic = "force-dynamic";
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL }) : null;

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Sign in to load saved preferences." }, { status: 401 });
  if (!pool) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  try {
    const result = await pool.query(
      'SELECT preferred_audio FROM user_preferences WHERE "userId" = $1 LIMIT 1',
      [userId]
    );
    const preferredAudio = result.rows[0]?.preferred_audio === "dub" ? "dub" : "sub";
    return NextResponse.json({ preferredAudio }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not load playback preferences." }, { status: 500 });
  }
}
