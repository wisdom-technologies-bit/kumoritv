import Image from "next/image";
import Link from "next/link";
import { auth } from "@/auth";
import { Pool } from "@neondatabase/serverless";

type Recommendation = {
  id: number;
  title: { romaji: string; english?: string | null };
  coverImage: { large: string; extraLarge?: string };
  averageScore?: number | null;
  format?: string | null;
  seasonYear?: number | null;
};
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL }) : null;

export default async function RecommendedAnime() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!pool || !userId) return null;

  try {
    const result = await pool.query(
      'SELECT "anilistId" FROM watch_progress WHERE "userId" = $1 ORDER BY progress_updated_at DESC LIMIT 6',
      [userId]
    );
    const ids = [...new Set(result.rows.map((row) => Number(row.anilistId)).filter((id) => Number.isSafeInteger(id) && id > 0))];
    if (!ids.length) return null;

    const query = `query($ids:[Int]){Page(page:1,perPage:36){media(id_in:$ids,type:ANIME,isAdult:false){id recommendations(sort:RATING_DESC,perPage:8){nodes{mediaRecommendation{id title{romaji english} coverImage{large extraLarge} averageScore format seasonYear}}}}}}`;
    const response = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query, variables: { ids } }),
      signal: AbortSignal.timeout(9000),
      next: { revalidate: 600 },
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const seen = new Set(ids);
    const recommendations: Recommendation[] = [];
    for (const source of payload.data?.Page?.media ?? []) {
      for (const node of source.recommendations?.nodes ?? []) {
        const anime = node.mediaRecommendation as Recommendation | null;
        if (!anime || seen.has(anime.id) || !anime.coverImage?.large) continue;
        seen.add(anime.id);
        recommendations.push(anime);
        if (recommendations.length >= 12) break;
      }
      if (recommendations.length >= 12) break;
    }
    if (!recommendations.length) return null;

    return <section className="section" aria-labelledby="recommended-anime-title">
      <div className="section-head"><div><h2 id="recommended-anime-title">Picked for your next watch</h2><p className="sub">Recommendations inspired by what you have been watching</p></div></div>
      <div className="rail">{recommendations.map((anime) => <Link className="anime" href={`/anime/${anime.id}`} key={anime.id}>
        <Image className="poster" src={anime.coverImage.extraLarge || anime.coverImage.large} alt={anime.title.english || anime.title.romaji} width={320} height={450} sizes="(max-width: 480px) 132px, (max-width: 760px) 145px, 16vw" quality={75}/>
        <h3>{anime.title.english || anime.title.romaji}</h3>
        <div className="meta">★ {anime.averageScore ? (anime.averageScore / 10).toFixed(1) : "—"} · {anime.format || "Anime"}{anime.seasonYear ? ` · ${anime.seasonYear}` : ""}</div>
      </Link>)}</div>
    </section>;
  } catch {
    return null;
  }
}
