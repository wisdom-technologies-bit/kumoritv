import Image from "next/image";
import Link from "next/link";
import { Crown, ArrowUpRight } from "lucide-react";
import SiteHeader from "@/components/site-header";

type PopularAnime = {
  id: number;
  title: { romaji: string; english?: string | null };
  coverImage: { large: string; extraLarge?: string };
  averageScore?: number | null;
  popularity?: number | null;
  format?: string | null;
  seasonYear?: number | null;
};

const POPULAR_QUERY = `query {
  Page(page: 1, perPage: 30) {
    media(type: ANIME, isAdult: false, sort: POPULARITY_DESC) {
      id
      title { romaji english }
      coverImage { large extraLarge }
      averageScore
      popularity
      format
      seasonYear
    }
  }
}`;

async function getPopular(): Promise<{ items: PopularAnime[]; failed: boolean }> {
  try {
    const response = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: POPULAR_QUERY }),
      next: { revalidate: 600 },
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
  title: "Popular Anime | KumoriTV",
  description: "Explore the most popular anime, ranked by AniList community popularity.",
};

export default async function PopularPage() {
  const { items, failed } = await getPopular();

  return (
    <main className="shell">
      <SiteHeader active="explore" />
      <section className="popular-hero glass">
        <div className="popular-hero-copy">
          <div className="eyebrow"><Crown size={14} style={{ display: "inline", verticalAlign: "middle" }} /> COMMUNITY FAVOURITES</div>
          <h1>The <span>popular</span> list.</h1>
          <p>Beloved worlds, unforgettable characters and fan-favourite stories. Start with the anime that viewers keep coming back to.</p>
          <div className="popular-meta"><span className="popular-live-dot" /> Ranked by AniList popularity · Refreshes every 10 minutes</div>
        </div>
        <div className="popular-crown" aria-hidden="true"><Crown size={70} strokeWidth={1.1} /></div>
      </section>

      <section className="section popular-section" aria-labelledby="popular-heading">
        <div className="section-head">
          <div><h2 id="popular-heading">Fan favourites</h2><p className="sub">A collection of the most widely followed anime</p></div>
          <Link className="popular-all-link" href="/browse">Explore all anime <ArrowUpRight size={14} /></Link>
        </div>

        {items.length ? (
          <div className="popular-grid">
            {items.map((anime, index) => (
              <Link className="popular-card" href={`/anime/${anime.id}`} key={anime.id}>
                <div className="popular-poster-wrap">
                  <Image className="popular-poster" src={anime.coverImage.extraLarge || anime.coverImage.large} alt={anime.title.english || anime.title.romaji} width={360} height={510} />
                  <span className="popular-rank" aria-label={`Rank ${index + 1}`}>#{index + 1}</span>
                </div>
                <div className="popular-card-copy">
                  <h3>{anime.title.english || anime.title.romaji}</h3>
                  <p>★ {anime.averageScore ? (anime.averageScore / 10).toFixed(1) : "—"} <span>·</span> {anime.format || "Anime"}{anime.seasonYear ? ` · ${anime.seasonYear}` : ""}</p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="popular-empty glass" role="status">
            <Crown size={25} />
            <h3>{failed ? "The popular list is unavailable." : "No popular titles found."}</h3>
            <p>{failed ? "We couldn’t reach the anime catalogue right now. Please try again shortly." : "There are no titles to show at the moment."}</p>
            <Link className="btn primary" href="/browse">Explore the catalogue</Link>
          </div>
        )}
      </section>
    </main>
  );
}
