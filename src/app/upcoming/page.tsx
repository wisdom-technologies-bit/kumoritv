import Image from "next/image";
import Link from "next/link";
import { CalendarClock, ArrowUpRight } from "lucide-react";
import SiteHeader from "@/components/site-header";

type UpcomingAnime = {
  id: number;
  title: { romaji: string; english?: string | null };
  coverImage: { large: string; extraLarge?: string };
  averageScore?: number | null;
  format?: string | null;
  episodes?: number | null;
  seasonYear?: number | null;
};

function getUpcomingSeason(date: Date) {
  const month = date.getUTCMonth() + 1;
  const currentIndex = month <= 3 ? 0 : month <= 6 ? 1 : month <= 9 ? 2 : 3;
  const seasons = ["WINTER", "SPRING", "SUMMER", "FALL"] as const;
  const nextIndex = (currentIndex + 1) % seasons.length;
  const year = date.getUTCFullYear() + (nextIndex === 0 ? 1 : 0);
  const season = seasons[nextIndex];
  return { season, year, label: season.charAt(0) + season.slice(1).toLowerCase() };
}

const UPCOMING_QUERY = `query($season: MediaSeason!, $year: Int!) {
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

async function getUpcoming(season: string, year: number): Promise<{ items: UpcomingAnime[]; failed: boolean }> {
  try {
    const response = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: UPCOMING_QUERY, variables: { season, year } }),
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
  title: "Upcoming Season Anime | KumoriTV",
  description: "Preview the next anime season and discover announced upcoming anime.",
};

export default async function UpcomingPage() {
  const upcoming = getUpcomingSeason(new Date());
  const { items, failed } = await getUpcoming(upcoming.season, upcoming.year);

  return (
    <main className="shell">
      <SiteHeader active="seasonal" />
      <section className="seasonal-hero glass">
        <div className="seasonal-hero-copy">
          <div className="eyebrow"><CalendarClock size={14} style={{ display: "inline", verticalAlign: "middle" }} /> A FIRST LOOK AT WHAT&apos;S NEXT</div>
          <h1>Coming <span>{upcoming.label} {upcoming.year}.</span></h1>
          <p>Get a head start on the next anime season. Browse announced series, discover new adaptations and find the shows to keep on your radar.</p>
          <div className="seasonal-meta"><span className="seasonal-live-dot" /> Upcoming season · Ranked by popularity</div>
        </div>
        <div className="seasonal-calendar" aria-hidden="true"><CalendarClock size={70} strokeWidth={1.1} /></div>
      </section>

      <section className="section seasonal-section" aria-labelledby="upcoming-heading">
        <div className="section-head">
          <div><h2 id="upcoming-heading">On the horizon</h2><p className="sub">The most followed announced titles for the next season</p></div>
          <Link className="seasonal-all-link" href="/seasonal">View current season <ArrowUpRight size={14} /></Link>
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
            <CalendarClock size={25} />
            <h3>{failed ? "Upcoming titles are unavailable." : "The next-season lineup isn't listed yet."}</h3>
            <p>{failed ? "We couldn’t reach the anime catalogue right now. Please try again shortly." : "Announcements may still be arriving. Check back as the season approaches."}</p>
            <Link className="btn primary" href="/browse">Explore the catalogue</Link>
          </div>
        )}
      </section>
    </main>
  );
}
