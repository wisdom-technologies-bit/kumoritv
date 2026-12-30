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
      'SELECT preferred_audio, preferred_theme, preferred_quality, preferred_playback_speed, autoplay_next, email_episode_updates, email_product_updates, subtitle_size, subtitle_background FROM user_preferences WHERE "userId" = $1 LIMIT 1',
      [userId]
    );
    const preferredAudio = result.rows[0]?.preferred_audio === "dub" ? "dub" : "sub";
    const theme = ["dark", "light", "system"].includes(String(result.rows[0]?.preferred_theme)) ? String(result.rows[0].preferred_theme) : "dark";
    const preferredQuality = ["auto", "1080p", "720p", "480p", "360p"].includes(String(result.rows[0]?.preferred_quality)) ? String(result.rows[0].preferred_quality) : "auto";
    const rawSpeed = Number(result.rows[0]?.preferred_playback_speed ?? 1);
    const playbackSpeed = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].includes(rawSpeed) ? rawSpeed : 1;
    const autoPlayNext = result.rows[0]?.autoplay_next !== false;
    const emailEpisodeUpdates = result.rows[0]?.email_episode_updates !== false;
    const emailProductUpdates = result.rows[0]?.email_product_updates === true;
    const subtitleSize = ["small", "medium", "large"].includes(String(result.rows[0]?.subtitle_size)) ? String(result.rows[0].subtitle_size) : "medium";
    const subtitleBackground = ["dark", "clear"].includes(String(result.rows[0]?.subtitle_background)) ? String(result.rows[0].subtitle_background) : "dark";
    return NextResponse.json({ preferredAudio, theme, preferredQuality, playbackSpeed, autoPlayNext, subtitleSize, subtitleBackground, notifications: { emailEpisodeUpdates, emailProductUpdates } }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not load playback preferences." }, { status: 500 });
  }
}
