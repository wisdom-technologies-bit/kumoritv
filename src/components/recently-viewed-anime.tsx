import Image from "next/image";
import Link from "next/link";
import { auth } from "@/auth";
import { Pool } from "@neondatabase/serverless";

type Anime = { id: number; title: { romaji: string; english?: string | null }; coverImage: { large: string; extraLarge?: string }; averageScore?: number | null; format?: string | null; seasonYear?: number | null };
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL }) : null;

export default async function RecentlyViewedAnime() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!pool || !userId) return null;
  try {
    const result = await pool.query(
      'SELECT "anilistId", MAX(progress_updated_at) AS "lastViewed" FROM watch_progress WHERE "userId" = $1 GROUP BY "anilistId" ORDER BY "lastViewed" DESC LIMIT 12',
      [userId]
    );
    const ids = result.rows.map((row) => Number(row.anilistId)).filter((id) => Number.isSafeInteger(id) && id > 0);
    if (!ids.length) return null;
    const query = `query($ids:[Int]){Page(page:1,perPage:12){media(id_in:$ids,type:ANIME,isAdult:false){id title{romaji english} coverImage{large extraLarge} averageScore format seasonYear}}}`;
    const response = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query, variables: { ids } }),
      signal: AbortSignal.timeout(9000),
      next: { revalidate: 300 },
    });
    if (!response.ok) return null;
    const media = (await response.json()).data?.Page?.media as Anime[] | undefined;
    if (!media?.length) return null;
    const byId = new Map(media.map((item) => [item.id, item]));
    const ordered = ids.map((id) => byId.get(id)).filter((item): item is Anime => Boolean(item));
    return <section className="section" aria-labelledby="recently-viewed-title">
      <div className="section-head"><div><h2 id="recently-viewed-title">Recently viewed</h2><p className="sub">Your latest anime activity</p></div><Link className="continue-history-link" href="/history">Full history →</Link></div>
      <div className="rail">{ordered.map((anime) => <Link className="anime" href={`/anime/${anime.id}`} key={anime.id}>
        <Image className="poster" src={anime.coverImage.extraLarge || anime.coverImage.large} alt={anime.title.english || anime.title.romaji} width={320} height={450} sizes="(max-width: 480px) 132px, (max-width: 760px) 145px, 16vw" quality={75}/>
        <h3>{anime.title.english || anime.title.romaji}</h3>
        <div className="meta">★ {anime.averageScore ? (anime.averageScore / 10).toFixed(1) : "—"} · {anime.format || "Anime"}{anime.seasonYear ? ` · ${anime.seasonYear}` : ""}</div>
      </Link>)}</div>
    </section>;
  } catch {
    return null;
  }
}
