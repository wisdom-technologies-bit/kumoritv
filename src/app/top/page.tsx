import Image from "next/image";
import Link from "next/link";
import { Trophy, ArrowUpRight } from "lucide-react";
import SiteHeader from "@/components/site-header";

type TopAnime = {
  id: number;
  title: { romaji: string; english?: string | null };
  coverImage: { large: string; extraLarge?: string };
  averageScore?: number | null;
  popularity?: number | null;
  format?: string | null;
  seasonYear?: number | null;
  episodes?: number | null;
};

const TOP_QUERY = `query {
  Page(page: 1, perPage: 30) {
    media(type: ANIME, isAdult: false, sort: SCORE_DESC) {
      id
      title { romaji english }
      coverImage { large extraLarge }
      averageScore
      popularity
      format
      seasonYear
      episodes
    }
  }
}`;

async function getTopAnime(): Promise<{ items: TopAnime[]; failed: boolean }> {
  try {
    const response = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: TOP_QUERY }),
      next: { revalidate: 1800 },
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
  title: "Top Rated Anime of All Time | KumoriTV",
  description: "Explore the highest-rated anime of all time, ranked by AniList community scores.",
};

export default async function TopAnimePage() {
  const { items, failed } = await getTopAnime();

  return (
    <main className="shell">
      <SiteHeader active="top" />
      <section className="top-anime-hero glass">
        <div className="top-anime-hero-copy">
          <div className="eyebrow"><Trophy size={14} style={{ display: "inline", verticalAlign: "middle" }} /> THE HIGHEST-RATED STORIES</div>
          <h1>Anime <span>hall of fame.</span></h1>
          <p>Critically loved classics and modern masterpieces. Explore the anime earning the highest community scores across generations.</p>
          <div className="top-anime-meta"><span className="top-anime-live-dot" /> Ranked by AniList score · Refreshes every 30 minutes</div>
        </div>
        <div className="top-anime-trophy" aria-hidden="true"><Trophy size={72} strokeWidth={1.1} /></div>
      </section>

      <section className="section top-anime-section" aria-labelledby="top-anime-heading">
        <div className="section-head">
          <div><h2 id="top-anime-heading">The all-time greats</h2><p className="sub">Highest average community scores on AniList</p></div>
          <Link className="top-anime-all-link" href="/popular">Browse popular anime <ArrowUpRight size={14} /></Link>
        </div>

        {items.length ? (
          <div className="top-anime-grid">
            {items.map((anime, index) => (
              <Link className="top-anime-card" href={`/anime/${anime.id}`} key={anime.id}>
                <div className="top-anime-poster-wrap">
                  <Image className="top-anime-poster" src={anime.coverImage.extraLarge || anime.coverImage.large} alt={anime.title.english || anime.title.romaji} width={360} height={510} />
                  <span className="top-anime-rank" aria-label={`Rank ${index + 1}`}>#{index + 1}</span>
                  {anime.averageScore ? <span className="top-anime-score">★ {(anime.averageScore / 10).toFixed(1)}</span> : null}
                </div>
                <div className="top-anime-card-copy">
                  <h3>{anime.title.english || anime.title.romaji}</h3>
                  <p>{anime.format || "Anime"}{anime.seasonYear ? ` · ${anime.seasonYear}` : ""}{anime.episodes ? ` · ${anime.episodes} eps` : ""}</p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="top-anime-empty glass" role="status">
            <Trophy size={25} />
            <h3>{failed ? "The top-rated list is unavailable." : "No top-rated titles found."}</h3>
            <p>{failed ? "We couldn’t reach the anime catalogue right now. Please try again shortly." : "There are no titles to show at the moment."}</p>
            <Link className="btn primary" href="/browse">Explore the catalogue</Link>
          </div>
        )}
      </section>
    </main>
  );
}
