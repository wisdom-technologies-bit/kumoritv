import Image from "next/image";
import Link from "next/link";
import { auth } from "@/auth";
import { Pool } from "@neondatabase/serverless";

type ProgressRow = { anilistId: number; episode: number; seconds: number; updatedAt: number | string };
type Anime = { id: number; title: { romaji: string; english?: string | null }; coverImage: { extraLarge: string; large: string }; episodes?: number | null; format?: string | null };

const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL }) : null;

function timeAgo(value: number | string) {
  const raw = typeof value === "number" ? value : Date.parse(value);
  const timestamp = Number.isFinite(raw) ? raw : Number(value);
  if (!Number.isFinite(timestamp) || timestamp <= 0) return "Recently watched";
  const date = timestamp < 1e12 ? timestamp * 1000 : timestamp;
  const minutes = Math.max(0, Math.floor((Date.now() - date) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d ago` : new Date(date).toLocaleDateString();
}

function timeLabel(value: number) {
  const seconds = Math.max(0, Math.floor(value));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export default async function ContinueWatching() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!pool || !userId) return null;

  let rows: ProgressRow[] = [];
  try {
    const result = await pool.query(
      'SELECT "anilistId", episode, progress_seconds AS seconds, progress_updated_at AS "updatedAt" FROM watch_progress WHERE "userId" = $1 AND progress_seconds > 15 ORDER BY progress_updated_at DESC LIMIT 12',
      [userId]
    );
    rows = result.rows as ProgressRow[];
  } catch {
    return null;
  }
  if (!rows.length) return null;

  const ids = rows.map((row) => Number(row.anilistId)).filter((id) => Number.isSafeInteger(id) && id > 0);
  if (!ids.length) return null;

  let media: Anime[] = [];
  try {
    const query = `query($ids:[Int]){Page(page:1,perPage:12){media(id_in:$ids,type:ANIME,isAdult:false){id title{romaji english} coverImage{extraLarge large} episodes format}}}`;
    const response = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query, variables: { ids } }),
      signal: AbortSignal.timeout(9000),
      next: { revalidate: 300 },
    });
    if (!response.ok) return null;
    media = (await response.json()).data?.Page?.media ?? [];
  } catch {
    return null;
  }

  const byId = new Map(media.map((anime) => [anime.id, anime]));
  const items = rows.map((row) => ({ row, anime: byId.get(Number(row.anilistId)) })).filter((item): item is { row: ProgressRow; anime: Anime } => Boolean(item.anime));
  if (!items.length) return null;

  return <section className="section continue-watching" aria-labelledby="continue-watching-title">
    <div className="section-head"><div><h2 id="continue-watching-title">Continue watching</h2><p className="sub">Pick up right where you left off</p></div><Link className="continue-history-link" href="/history">View history →</Link></div>
    <div className="continue-rail">{items.map(({ row, anime }) => {
      const title = anime.title.english || anime.title.romaji;
      return <article className="continue-card glass" key={anime.id}>
        <Link className="continue-poster-link" href={`/watch/${anime.id}`} aria-label={`Continue ${title}, episode ${row.episode}`}>
          <Image src={anime.coverImage.extraLarge || anime.coverImage.large} alt="" width={320} height={450} sizes="(max-width: 600px) 42vw, 220px" quality={75} className="continue-poster"/>
          <span className="continue-play">▶</span>
        </Link>
        <div className="continue-copy"><Link href={`/watch/${anime.id}`}><h3>{title}</h3></Link><p className="meta">Episode {row.episode}{anime.episodes ? ` of ${anime.episodes}` : ""} · {timeLabel(Number(row.seconds))}</p><p className="continue-updated" aria-label={`Last watched ${timeAgo(row.updatedAt)}`}>{timeAgo(row.updatedAt)}</p><Link className="continue-resume" href={`/watch/${anime.id}`}>Resume <span aria-hidden="true">→</span></Link></div>
      </article>;
    })}</div>
  </section>;
}
