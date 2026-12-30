import Image from "next/image";
import Link from "next/link";
import { CalendarDays, ArrowUpRight } from "lucide-react";
import SiteHeader from "@/components/site-header";

type SeasonalAnime = {
  id: number;
  title: { romaji: string; english?: string | null };
  coverImage: { large: string; extraLarge?: string };
  averageScore?: number | null;
  format?: string | null;
  episodes?: number | null;
  seasonYear?: number | null;
};

function getCurrentSeason(date: Date) {
  const month = date.getUTCMonth() + 1;
  const season = month <= 3 ? "WINTER" : month <= 6 ? "SPRING" : month <= 9 ? "SUMMER" : "FALL";
  const year = date.getUTCFullYear();
  return { season, year, label: season.charAt(0) + season.slice(1).toLowerCase() };
}

const SEASON_QUERY = `query($season: MediaSeason!, $year: Int!) {
  Page(page: 1, perPage: 30) {
    media(type: ANIME, isAdult: false, season: $season, seasonYear: $year, sort: POPULARITY_DESC) {
      id
      title { romaji english }
      coverImage { large extraLarge }
      averageScore
      format
      episodes
      seasonYear
    }
  }
}`;

async function getSeasonal(season: string, year: number): Promise<{ items: SeasonalAnime[]; failed: boolean }> {
  try {
    const response = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: SEASON_QUERY, variables: { season, year } }),
      next: { revalidate: 900 },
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
  title: "Current Season Anime | KumoriTV",
  description: "Discover the anime airing this season, with current-season listings from AniList.",
};

export default async function SeasonalPage() {
  const current = getCurrentSeason(new Date());
  const { items, failed } = await getSeasonal(current.season, current.year);

  return (
    <main className="shell">
      <SiteHeader active="seasonal" />
      <section className="seasonal-hero glass">
        <div className="seasonal-hero-copy">
          <div className="eyebrow"><CalendarDays size={14} style={{ display: "inline", verticalAlign: "middle" }} /> THE CURRENT ANIME LINEUP</div>
          <h1>{current.label} <span>{current.year}.</span></h1>
          <p>New episodes, fresh adventures and the shows shaping this anime season. Find what to add to your watchlist.</p>
          <div className="seasonal-meta"><span className="seasonal-live-dot" /> Current season · Ranked by popularity</div>
        </div>
        <div className="seasonal-calendar" aria-hidden="true"><CalendarDays size={70} strokeWidth={1.1} /></div>
      </section>

      <section className="section seasonal-section" aria-labelledby="seasonal-heading">
        <div className="section-head">
          <div><h2 id="seasonal-heading">Airing this season</h2><p className="sub">The most followed titles from the current seasonal lineup</p></div>
          <Link className="seasonal-all-link" href="/browse">Explore all anime <ArrowUpRight size={14} /></Link>
        </div>

        {items.length ? (
          <div className="seasonal-grid">
            {items.map((anime, index) => (
              <Link className="seasonal-card" href={`/anime/${anime.id}`} key={anime.id}>
                <div className="seasonal-poster-wrap">
                  <Image className="seasonal-poster" src={anime.coverImage.extraLarge || anime.coverImage.large} alt={anime.title.english || anime.title.romaji} width={360} height={510} />
                  <span className="seasonal-rank" aria-label={`Rank ${index + 1}`}>#{index + 1}</span>
                </div>
                <div className="seasonal-card-copy">
                  <h3>{anime.title.english || anime.title.romaji}</h3>
                  <p>★ {anime.averageScore ? (anime.averageScore / 10).toFixed(1) : "—"} <span>·</span> {anime.format || "Anime"}{anime.episodes ? ` · ${anime.episodes} eps` : ""}</p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="seasonal-empty glass" role="status">
            <CalendarDays size={25} />
            <h3>{failed ? "The seasonal lineup is unavailable." : "No seasonal titles found."}</h3>
            <p>{failed ? "We couldn’t reach the anime catalogue right now. Please try again shortly." : "There are no titles listed for this season yet."}</p>
            <Link className="btn primary" href="/browse">Explore the catalogue</Link>
          </div>
        )}
      </section>
    </main>
  );
}
