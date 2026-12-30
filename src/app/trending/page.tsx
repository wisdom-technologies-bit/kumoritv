import Image from "next/image";
import Link from "next/link";
import { Flame, ArrowUpRight } from "lucide-react";
import SiteHeader from "@/components/site-header";

type TrendingAnime = {
  id: number;
  title: { romaji: string; english?: string | null };
  coverImage: { large: string; extraLarge?: string };
  averageScore?: number | null;
  popularity?: number | null;
  episodes?: number | null;
  format?: string | null;
  seasonYear?: number | null;
};

const TRENDING_QUERY = `query {
  Page(page: 1, perPage: 30) {
    media(type: ANIME, isAdult: false, sort: TRENDING_DESC) {
      id
      title { romaji english }
      coverImage { large extraLarge }
      averageScore
      popularity
      episodes
      format
      seasonYear
    }
  }
}`;

async function getTrending(): Promise<{ items: TrendingAnime[]; failed: boolean }> {
  try {
    const response = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: TRENDING_QUERY }),
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return { items: [], failed: true };
    const result = await response.json();
    return { items: result.data?.Page?.media ?? [], failed: false };
  } catch {
    return { items: [], failed: true };
  }
}

export const metadata = {
  title: "Trending Anime | KumoriTV",
  description: "See the anime gaining momentum right now, ranked by AniList trending activity.",
};

export default async function TrendingPage() {
  const { items, failed } = await getTrending();

  return (
    <main className="shell">
      <SiteHeader active="trending" />
      <section className="trending-hero glass">
        <div className="trending-hero-copy">
          <div className="eyebrow"><Flame size={14} style={{ display: "inline", verticalAlign: "middle" }} /> WHAT THE COMMUNITY IS WATCHING</div>
          <h1>Trending <span>anime.</span></h1>
          <p>Stories picking up momentum across the anime community. Find your next obsession while everyone’s talking about it.</p>
          <div className="trending-meta"><span className="trending-live-dot" /> Updated from AniList · Refreshes every 5 minutes</div>
        </div>
        <div className="trending-flame" aria-hidden="true"><Flame size={76} strokeWidth={1.1} /></div>
      </section>

      <section className="section trending-section" aria-labelledby="trending-heading">
        <div className="section-head">
          <div><h2 id="trending-heading">Popular momentum</h2><p className="sub">The titles generating the most buzz right now</p></div>
          <Link className="trending-all-link" href="/browse">Explore all anime <ArrowUpRight size={14} /></Link>
        </div>

        {items.length ? (
          <div className="trending-grid">
            {items.map((anime, index) => (
              <Link className="trending-card" href={`/anime/${anime.id}`} key={anime.id}>
                <div className="trending-poster-wrap">
                  <Image className="trending-poster" src={anime.coverImage.extraLarge || anime.coverImage.large} alt={anime.title.english || anime.title.romaji} width={360} height={510} />
                  <span className="trending-rank" aria-label={`Rank ${index + 1}`}>#{index + 1}</span>
                </div>
                <div className="trending-card-copy">
                  <h3>{anime.title.english || anime.title.romaji}</h3>
                  <p>★ {anime.averageScore ? (anime.averageScore / 10).toFixed(1) : "—"} <span>·</span> {anime.format || "Anime"}{anime.seasonYear ? ` · ${anime.seasonYear}` : ""}</p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="trending-empty glass" role="status">
            <Flame size={25} />
            <h3>{failed ? "Trending is taking a breather." : "No trending titles found."}</h3>
            <p>{failed ? "We couldn’t reach the anime catalogue right now. Please try again shortly." : "There are no titles to show at the moment."}</p>
            <Link className="btn primary" href="/browse">Explore the catalogue</Link>
          </div>
        )}
      </section>
    </main>
  );
}
