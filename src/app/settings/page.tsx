import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Pool } from "@neondatabase/serverless";
import { auth, signOut } from "@/auth";
import { SessionManager } from "@/components/session-manager";
import AniListSync from "@/components/anilist-sync";

export const dynamic = "force-dynamic";

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : null;

type SettingsPageProps = {
  searchParams: Promise<{ saved?: string; error?: string }>;
};

async function savePreferences(formData: FormData) {
  "use server";
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/login");

  const audio = String(formData.get("audio") ?? "");
  const quality = String(formData.get("quality") ?? "");
  const theme = String(formData.get("theme") ?? "system");
  const playbackSpeed = Number(formData.get("playbackSpeed") ?? 1);
  const autoPlayNext = formData.get("autoPlayNext") === "on";
  const subtitleSize = String(formData.get("subtitleSize") ?? "medium");
  const subtitleBackground = String(formData.get("subtitleBackground") ?? "dark");
  const emailEpisodeUpdates = formData.get("emailEpisodeUpdates") === "on";
  const emailProductUpdates = formData.get("emailProductUpdates") === "on";
  const allowedGenres = ["Action", "Adventure", "Comedy", "Drama", "Ecchi", "Fantasy", "Horror", "Mahou Shoujo", "Mecha", "Music", "Mystery", "Psychological", "Romance", "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Thriller"]; 
  const genres = formData.getAll("genres").map(String);
  if (!["sub", "dub"].includes(audio) || !["auto", "1080p", "720p", "480p", "360p"].includes(quality) || !["dark", "light", "system"].includes(theme) || ![0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].includes(playbackSpeed) || !["small", "medium", "large"].includes(subtitleSize) || !["dark", "clear"].includes(subtitleBackground) || genres.some((genre) => !allowedGenres.includes(genre)) || genres.length > allowedGenres.length) {
    redirect("/settings?error=invalid");
  }
  if (!process.env.DATABASE_URL) redirect("/settings?error=database");

  const db = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await db.query(
      'INSERT INTO user_preferences ("userId", preferred_audio, preferred_quality, preferred_genres, preferred_theme, preferred_playback_speed, autoplay_next, email_episode_updates, email_product_updates, subtitle_size, subtitle_background, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW()) ON CONFLICT ("userId") DO UPDATE SET preferred_audio = EXCLUDED.preferred_audio, preferred_quality = EXCLUDED.preferred_quality, preferred_genres = EXCLUDED.preferred_genres, preferred_theme = EXCLUDED.preferred_theme, preferred_playback_speed = EXCLUDED.preferred_playback_speed, autoplay_next = EXCLUDED.autoplay_next, email_episode_updates = EXCLUDED.email_episode_updates, email_product_updates = EXCLUDED.email_product_updates, subtitle_size = EXCLUDED.subtitle_size, subtitle_background = EXCLUDED.subtitle_background, updated_at = NOW()',
      [userId, audio, quality, genres, theme, playbackSpeed, autoPlayNext, emailEpisodeUpdates, emailProductUpdates, subtitleSize, subtitleBackground]
    );
  } catch {
    redirect("/settings?error=database");
  } finally {
    await db.end();
  }
  redirect("/settings?saved=1");
}

async function logout() {
  "use server";
  await signOut({ redirectTo: "/" });
}

export default async function AccountSettingsPage({ searchParams }: SettingsPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=%2Fsettings");

  const params = await searchParams;
  let audio = "sub";
  let quality = "auto";
  let theme = "system";
  let playbackSpeed = 1;
  let autoPlayNext = true;
  let subtitleSize = "medium";
  let subtitleBackground = "dark";
  let emailEpisodeUpdates = true;
  let emailProductUpdates = false;
  let genres: string[] = [];
  let databaseReady = Boolean(pool);

  if (pool && session.user.id) {
    try {
      const result = await pool.query(
        'SELECT preferred_audio, preferred_quality, preferred_genres, preferred_theme, preferred_playback_speed, autoplay_next, email_episode_updates, email_product_updates, subtitle_size, subtitle_background FROM user_preferences WHERE "userId" = $1 LIMIT 1',
        [session.user.id]
      );
      if (result.rows[0]) {
        audio = result.rows[0].preferred_audio === "dub" ? "dub" : "sub";
        const storedQuality = String(result.rows[0].preferred_quality ?? "auto");
        quality = ["auto", "1080p", "720p", "480p", "360p"].includes(storedQuality) ? storedQuality : "auto";
        genres = Array.isArray(result.rows[0].preferred_genres) ? result.rows[0].preferred_genres.map(String) : [];
        const storedTheme = String(result.rows[0].preferred_theme ?? "system");
        theme = ["dark", "light", "system"].includes(storedTheme) ? storedTheme : "system";
        const storedSpeed = Number(result.rows[0].preferred_playback_speed ?? 1);
        playbackSpeed = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].includes(storedSpeed) ? storedSpeed : 1;
        autoPlayNext = result.rows[0].autoplay_next !== false;
        subtitleSize = ["small", "medium", "large"].includes(String(result.rows[0].subtitle_size)) ? String(result.rows[0].subtitle_size) : "medium";
        subtitleBackground = ["dark", "clear"].includes(String(result.rows[0].subtitle_background)) ? String(result.rows[0].subtitle_background) : "dark";
        emailEpisodeUpdates = result.rows[0].email_episode_updates !== false;
        emailProductUpdates = result.rows[0].email_product_updates === true;
      }
    } catch {
      databaseReady = false;
    }
  }

  return (
    <main className="shell account-settings-page">
      <section className="account-settings-hero glass">
        <div className="account-settings-avatar">
          {session.user.image ? <Image src={session.user.image} alt="" width={72} height={72} unoptimized /> : <span>{(session.user.name || session.user.email || "K").slice(0, 1).toUpperCase()}</span>}
        </div>
        <div>
          <p className="eyebrow">YOUR KUMORI SPACE</p>
          <h1>Account settings</h1>
          <p>Manage your account and playback defaults.</p>
        </div>
      </section>

      {params.saved === "1" && <p className="settings-alert success" role="status">Your preferences have been saved.</p>}
      {params.error === "invalid" && <p className="settings-alert error" role="alert">Choose a valid audio and quality preference.</p>}
      {params.error === "database" && <p className="settings-alert error" role="alert">Settings could not be saved. Check that the Neon database and schema are configured.</p>}

      <div className="account-settings-grid">
        <section className="settings-card glass">
          <p className="eyebrow">PROFILE</p>
          <h2>Account information</h2>
          <dl className="settings-profile-list">
            <div><dt>Display name</dt><dd>{session.user.name || "Not set"}</dd></div>
            <div><dt>Email address</dt><dd>{session.user.email || "Not provided by sign-in provider"}</dd></div>
            <div><dt>Sign-in status</dt><dd>Signed in</dd></div>
          </dl>
          <p className="settings-help">Your name and email are provided by your sign-in method. Profile editing will be available in a later account update.</p>
        </section>

        <section className="settings-card glass">
          <p className="eyebrow">WATCH EXPERIENCE</p>
          <h2>Playback preferences</h2>
          <form action={savePreferences} className="settings-form">
            <label>Preferred audio
              <select name="audio" defaultValue={audio}>
                <option value="sub">Japanese · Sub</option>
                <option value="dub">English · Dub</option>
              </select>
            </label>
            <label>Colour theme
              <select name="theme" defaultValue={theme}>
                <option value="system">Match device setting</option>
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </select>
            </label>
            <label>Default playback speed
              <select name="playbackSpeed" defaultValue={String(playbackSpeed)}>
                {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((speed) => <option key={speed} value={speed}>{speed}×</option>)}
              </select>
            </label>
            <label className="settings-genre-option"><input type="checkbox" name="autoPlayNext" defaultChecked={autoPlayNext}/><span>Automatically play the next episode</span></label>
            <label>Subtitle text size
              <select name="subtitleSize" defaultValue={subtitleSize}>
                <option value="small">Small</option>
                <option value="medium">Medium</option>
                <option value="large">Large</option>
              </select>
            </label>
            <label>Subtitle background
              <select name="subtitleBackground" defaultValue={subtitleBackground}>
                <option value="dark">Dark</option>
                <option value="clear">Transparent</option>
              </select>
            </label>
            <label>Preferred video quality
              <select name="quality" defaultValue={quality}>
                <option value="auto">Auto / Best available</option>
                <option value="1080p">1080p</option>
                <option value="720p">720p</option>
                <option value="480p">480p</option>
                <option value="360p">360p</option>
              </select>
            </label>
            <fieldset className="settings-genre-fieldset">
              <legend>Preferred anime genres</legend>
              <p className="settings-help">Choose the genres you enjoy. You can select more than one or leave them all unchecked.</p>
              <div className="settings-genre-grid">
                {["Action", "Adventure", "Comedy", "Drama", "Ecchi", "Fantasy", "Horror", "Mahou Shoujo", "Mecha", "Music", "Mystery", "Psychological", "Romance", "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Thriller"].map((genre) => (
                  <label className="settings-genre-option" key={genre}>
                    <input type="checkbox" name="genres" value={genre} defaultChecked={genres.includes(genre)} />
                    <span>{genre}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="settings-genre-fieldset">
              <legend>Email notifications</legend>
              <p className="settings-help">Choose which optional updates KumoriTV may email you. Essential account and security messages are not affected.</p>
              <label className="settings-genre-option"><input type="checkbox" name="emailEpisodeUpdates" defaultChecked={emailEpisodeUpdates}/><span>Episode and anime updates</span></label>
              <label className="settings-genre-option"><input type="checkbox" name="emailProductUpdates" defaultChecked={emailProductUpdates}/><span>Product news and feature announcements</span></label>
            </fieldset>
            <button className="btn primary settings-save" type="submit" disabled={!databaseReady}>Save preferences</button>
            {!databaseReady && <p className="settings-help" role="status">Connect Neon and apply db/schema.sql to save preferences across devices.</p>}
          </form>
        </section>
      </div>

      <section className="settings-card glass settings-security">
        <p className="eyebrow">ANILIST</p>
        <h2>Library synchronization</h2>
        <AniListSync />
      </section>

      <section className="settings-card glass settings-security">
        <p className="eyebrow">SECURITY</p>
        <h2>Account access</h2>
        <p className="settings-help">Review active sign-ins and revoke access from devices you no longer use.</p>
        <SessionManager />
        <p className="settings-help">You can also end the current session on this device.</p>
        <div className="settings-actions">
          <Link className="btn" href="/">Back to browsing</Link>
          <form action={logout}><button className="btn settings-signout" type="submit">Sign out</button></form>
        </div>
      </section>
    </main>
  );
}
