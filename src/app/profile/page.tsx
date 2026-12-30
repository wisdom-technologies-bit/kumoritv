import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Pool } from "@neondatabase/serverless";
import { auth } from "@/auth";

export const dynamic = "force-dynamic";

type ProfileStats = {
  watchlist: number;
  watching: number;
  completed: number;
  planned: number;
  progress: number;
};

const emptyStats: ProfileStats = {
  watchlist: 0,
  watching: 0,
  completed: 0,
  planned: 0,
  progress: 0
};

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=%2Fprofile");

  let stats = emptyStats;
  let statsAvailable = false;

  if (process.env.DATABASE_URL && session.user.id) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
      const result = await pool.query(
        `SELECT
          (SELECT COUNT(*)::int FROM watchlist WHERE "userId" = $1) AS watchlist,
          (SELECT COUNT(*)::int FROM watchlist WHERE "userId" = $1 AND UPPER(status) = 'CURRENT') AS watching,
          (SELECT COUNT(*)::int FROM watchlist WHERE "userId" = $1 AND UPPER(status) = 'COMPLETED') AS completed,
          (SELECT COUNT(*)::int FROM watchlist WHERE "userId" = $1 AND UPPER(status) IN ('PLANNING', 'PLANNED')) AS planned,
          (SELECT COUNT(*)::int FROM watch_progress WHERE "userId" = $1) AS progress`,
        [session.user.id]
      );
      const row = result.rows[0];
      if (row) {
        stats = {
          watchlist: Number(row.watchlist) || 0,
          watching: Number(row.watching) || 0,
          completed: Number(row.completed) || 0,
          planned: Number(row.planned) || 0,
          progress: Number(row.progress) || 0
        };
        statsAvailable = true;
      }
    } catch {
      statsAvailable = false;
    } finally {
      await pool.end();
    }
  }

  const displayName = session.user.name?.trim() || "Kumori viewer";
  const initial = (displayName || session.user.email || "K").slice(0, 1).toUpperCase();

  return (
    <main className="shell account-settings-page profile-page">
      <section className="profile-hero glass">
        <div className="profile-avatar">
          {session.user.image
            ? <Image src={session.user.image} alt={`${displayName} profile avatar`} width={112} height={112} unoptimized />
            : <span>{initial}</span>}
        </div>
        <div className="profile-identity">
          <p className="eyebrow">KUMORITV MEMBER</p>
          <h1>{displayName}</h1>
          <p>{session.user.email || "Connected account"}</p>
          <div className="profile-actions">
            <Link className="btn primary" href="/settings">Edit account settings</Link>
            <Link className="btn" href="/browse">Explore anime</Link>
          </div>
        </div>
      </section>

      <section className="profile-stats-section">
        <div className="section-head">
          <div><p className="eyebrow">YOUR LIBRARY</p><h2>Watching activity</h2></div>
          <Link className="profile-text-link" href="/watchlist">Open watchlist <span aria-hidden="true">→</span></Link>
        </div>
        <div className="profile-stat-grid">
          <article className="profile-stat glass"><span>Watchlist titles</span><strong>{stats.watchlist}</strong></article>
          <article className="profile-stat glass"><span>Watching</span><strong>{stats.watching}</strong></article>
          <article className="profile-stat glass"><span>Completed</span><strong>{stats.completed}</strong></article>
          <article className="profile-stat glass"><span>Plan to watch</span><strong>{stats.planned}</strong></article>
          <article className="profile-stat glass"><span>Saved progress</span><strong>{stats.progress}</strong></article>
        </div>
        {!statsAvailable && <p className="settings-help profile-note" role="status">Your account is connected. Library totals will appear when the Neon database is configured and its schema is applied.</p>}
      </section>

      <section className="profile-bottom-grid">
        <article className="settings-card glass">
          <p className="eyebrow">ACCOUNT</p>
          <h2>Profile information</h2>
          <dl className="settings-profile-list">
            <div><dt>Display name</dt><dd>{displayName}</dd></div>
            <div><dt>Email</dt><dd>{session.user.email || "Not shared by provider"}</dd></div>
            <div><dt>Account status</dt><dd>Authenticated</dd></div>
          </dl>
        </article>
        <article className="settings-card glass">
          <p className="eyebrow">KEEP WATCHING</p>
          <h2>Your Kumori space</h2>
          <p className="settings-help">Your watchlist and saved playback progress help you pick up where you left off.</p>
          <div className="profile-quick-links">
            <Link href="/watchlist">View my watchlist <span aria-hidden="true">→</span></Link>
            <Link href="/settings">Playback and account settings <span aria-hidden="true">→</span></Link>
            <Link href="/browse">Find your next anime <span aria-hidden="true">→</span></Link>
          </div>
        </article>
      </section>
    </main>
  );
}
