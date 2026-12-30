import Image from "next/image";
import Link from "next/link";
import { RefreshCw, ArrowUpRight } from "lucide-react";
import SiteHeader from "@/components/site-header";

type UpdatedAnime = {
  id: number;
  title: { romaji: string; english?: string | null };
  coverImage: { large: string; extraLarge?: string };
  averageScore?: number | null;
  format?: string | null;
  status?: string | null;
  updatedAt?: number | null;
  episodes?: number | null;
};

const UPDATED_QUERY = `query {
  Page(page: 1, perPage: 30) {
    media(type: ANIME, isAdult: false, sort: UPDATED_AT_DESC) {
      id
      title { romaji english }
      coverImage { large extraLarge }
      averageScore
      format
      status
      updatedAt
      episodes
    }
  }
}`;

async function getRecentlyUpdated(): Promise<{ items: UpdatedAnime[]; failed: boolean }> {
  try {
    const response = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: UPDATED_QUERY }),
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
  title: "Recently Updated Anime | KumoriTV",
  description: "Discover anime with the latest catalogue updates on KumoriTV.",
};

function formatUpdatedAt(timestamp?: number | null) {
  if (!timestamp) return "Update time unavailable";
  return `Catalogue updated ${new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(timestamp * 1000))}`;
}

export default async function RecentlyUpdatedPage() {
  const { items, failed } = await getRecentlyUpdated();

  return (
    <main className="shell">
      <SiteHeader active="updated" />
      <section className="updated-hero glass">
        <div className="updated-hero-copy">
          <div className="eyebrow"><RefreshCw size={14} style={{ display: "inline", verticalAlign: "middle" }} /> FRESH FROM THE CATALOGUE</div>
          <h1>Recently <span>updated.</span></h1>
          <p>Catch the latest changes across the anime catalogue. Find newly refreshed listings and revisit the series you follow.</p>
          <div className="updated-meta"><span className="updated-live-dot" /> Sorted by latest catalogue update · Refreshes every 5 minutes</div>
        </div>
        <div className="updated-icon" aria-hidden="true"><RefreshCw size={70} strokeWidth={1.1} /></div>
      </section>

      <section className="section updated-section" aria-labelledby="updated-heading">
        <div className="section-head">
          <div><h2 id="updated-heading">Latest catalogue activity</h2><p className="sub">Anime entries most recently updated on AniList</p></div>
          <Link className="updated-all-link" href="/browse">Explore all anime <ArrowUpRight size={14} /></Link>
        </div>

        {items.length ? (
          <div className="updated-grid">
            {items.map((anime, index) => (
              <Link className="updated-card" href={`/anime/${anime.id}`} key={anime.id}>
                <div className="updated-poster-wrap">
                  <Image className="updated-poster" src={anime.coverImage.extraLarge || anime.coverImage.large} alt={anime.title.english || anime.title.romaji} width={360} height={510} />
                  <span className="updated-rank" aria-label={`Rank ${index + 1}`}>#{index + 1}</span>
                </div>
                <div className="updated-card-copy">
                  <h3>{anime.title.english || anime.title.romaji}</h3>
                  <p>★ {anime.averageScore ? (anime.averageScore / 10).toFixed(1) : "—"} <span>·</span> {anime.format || "Anime"}{anime.status ? ` · ${anime.status.replaceAll("_", " ").toLowerCase()}` : ""}</p>
                  <small>{formatUpdatedAt(anime.updatedAt)}</small>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="updated-empty glass" role="status">
            <RefreshCw size={25} />
            <h3>{failed ? "Recent updates are unavailable." : "No updated titles found."}</h3>
            <p>{failed ? "We couldn’t reach the anime catalogue right now. Please try again shortly." : "There are no recently updated titles to show at the moment."}</p>
            <Link className="btn primary" href="/browse">Explore the catalogue</Link>
          </div>
        )}
      </section>
    </main>
  );
}
