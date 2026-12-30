import Image from "next/image";
import Link from "next/link";
import { Radio, ArrowUpRight } from "lucide-react";
import SiteHeader from "@/components/site-header";

type ReleasedAnime = {
  id: number;
  title: { romaji: string; english?: string | null };
  coverImage: { large: string; extraLarge?: string };
  averageScore?: number | null;
  format?: string | null;
  episodes?: number | null;
  startDate?: { year?: number | null; month?: number | null; day?: number | null } | null;
  status?: string | null;
};

const RELEASED_QUERY = `query {
  Page(page: 1, perPage: 30) {
    media(type: ANIME, isAdult: false, status: RELEASING, sort: START_DATE_DESC) {
      id
      title { romaji english }
      coverImage { large extraLarge }
      averageScore
      format
      episodes
      startDate { year month day }
      status
    }
  }
}`;

async function getRecentlyReleased(): Promise<{ items: ReleasedAnime[]; failed: boolean }> {
  try {
    const response = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: RELEASED_QUERY }),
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
  title: "Recently Released Anime | KumoriTV",
  description: "Find anime currently airing and recently released, ordered by premiere date.",
};

function premiereDate(date?: ReleasedAnime["startDate"]) {
  if (!date?.year) return "Premiere date TBA";
  const month = date.month ?? 1;
  const day = date.day ?? 1;
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(Date.UTC(date.year, month - 1, day)));
}

export default async function RecentlyReleasedPage() {
  const { items, failed } = await getRecentlyReleased();

  return (
    <main className="shell">
      <SiteHeader active="released" />
      <section className="released-hero glass">
        <div className="released-hero-copy">
          <div className="eyebrow"><Radio size={14} style={{ display: "inline", verticalAlign: "middle" }} /> CURRENTLY ON THE AIR</div>
          <h1>Freshly <span>released.</span></h1>
          <p>Stay close to the latest premieres. Discover anime currently airing, explore new stories and find your next weekly watch.</p>
          <div className="released-meta"><span className="released-live-dot" /> Currently airing · Newest premieres first</div>
        </div>
        <div className="released-icon" aria-hidden="true"><Radio size={70} strokeWidth={1.1} /></div>
      </section>

      <section className="section released-section" aria-labelledby="released-heading">
        <div className="section-head">
          <div><h2 id="released-heading">Now airing</h2><p className="sub">Currently releasing anime, ordered by premiere date</p></div>
          <Link className="released-all-link" href="/seasonal">Explore this season <ArrowUpRight size={14} /></Link>
        </div>

        {items.length ? (
          <div className="released-grid">
            {items.map((anime, index) => (
              <Link className="released-card" href={`/anime/${anime.id}`} key={anime.id}>
                <div className="released-poster-wrap">
                  <Image className="released-poster" src={anime.coverImage.extraLarge || anime.coverImage.large} alt={anime.title.english || anime.title.romaji} width={360} height={510} />
                  <span className="released-rank" aria-label={`Rank ${index + 1}`}>#{index + 1}</span>
                  <span className="released-airing">AIRING</span>
                </div>
                <div className="released-card-copy">
                  <h3>{anime.title.english || anime.title.romaji}</h3>
                  <p>★ {anime.averageScore ? (anime.averageScore / 10).toFixed(1) : "—"} <span>·</span> {anime.format || "Anime"}{anime.episodes ? ` · ${anime.episodes} eps` : ""}</p>
                  <small>Premiere: {premiereDate(anime.startDate)}</small>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="released-empty glass" role="status">
            <Radio size={25} />
            <h3>{failed ? "New releases are unavailable." : "No currently airing titles found."}</h3>
            <p>{failed ? "We couldn’t reach the anime catalogue right now. Please try again shortly." : "There are no currently airing titles listed at the moment."}</p>
            <Link className="btn primary" href="/browse">Explore the catalogue</Link>
          </div>
        )}
      </section>
    </main>
  );
}
