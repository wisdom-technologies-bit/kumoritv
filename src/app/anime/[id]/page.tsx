import Image from "next/image";
import Link from "next/link";
import { Star, CalendarDays, Clock3, Heart, Users, ExternalLink } from "lucide-react";
import SiteHeader from "@/components/site-header";
import WatchlistButton from "@/components/watchlist-button";
import FavoriteButton from "@/components/favorite-button";
import PersonalRating from "@/components/personal-rating";
import { fetchJsonWithRetry } from "@/lib/fetch-json-timeout";

type Anime = {
  id: number;
  title: { romaji: string; english?: string | null; native?: string | null };
  synonyms: string[];
  description?: string | null;
  coverImage: { extraLarge: string; large: string };
  bannerImage?: string | null;
  averageScore?: number | null;
  meanScore?: number | null;
  popularity?: number | null;
  favourites?: number | null;
  episodes?: number | null;
  duration?: number | null;
  format?: string | null;
  status?: string | null;
  source?: string | null;
  countryOfOrigin?: string | null;
  season?: string | null;
  seasonYear?: number | null;
  startDate?: { year?: number | null; month?: number | null; day?: number | null } | null;
  endDate?: { year?: number | null; month?: number | null; day?: number | null } | null;
  genres: string[];
  studios: { nodes: { id: number; name: string; isAnimationStudio: boolean }[] };
  tags: { id: number; name: string; rank: number; isMediaSpoiler: boolean; isGeneralSpoiler: boolean }[];
  externalLinks: { id: number; site: string; url: string; type?: string | null }[];
  recommendations: { nodes: { mediaRecommendation: { id: number; title: { romaji: string; english?: string | null }; coverImage: { large: string; extraLarge: string }; averageScore?: number | null; format?: string | null; seasonYear?: number | null } | null }[] };
};

const ANILIST_QUERY = `query($id:Int){
  Media(id:$id,type:ANIME,isAdult:false){
    id title{romaji english native} synonyms description(asHtml:false)
    coverImage{extraLarge large} bannerImage
    averageScore meanScore popularity favourites episodes duration format status source
    countryOfOrigin season seasonYear startDate{year month day} endDate{year month day}
    genres
    studios(isMain:true){nodes{id name isAnimationStudio}}
    tags{ id name rank isMediaSpoiler isGeneralSpoiler }
    externalLinks{id site url type}
    recommendations(sort:RATING_DESC,perPage:12){nodes{mediaRecommendation{id title{romaji english} coverImage{large extraLarge} averageScore format seasonYear}}}
  }
}`;

function formatDate(date: Anime["startDate"]) {
  if (!date?.year) return null;
  const month = date.month ? String(date.month).padStart(2, "0") : null;
  const day = date.day ? String(date.day).padStart(2, "0") : null;
  return [date.year, month, day].filter(Boolean).join("-");
}

function readable(value?: string | null) {
  if (!value) return "Not listed";
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default async function AnimePage({ params }: { params: Promise<{ id: string }> }) {
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id < 1) {
    return <main className="shell"><SiteHeader active="discover" /><section className="glass detail-empty"><h1>Anime not found</h1><p className="meta">That catalogue ID is not valid.</p><Link className="btn primary" href="/browse">Explore anime</Link></section></main>;
  }

  let anime: Anime | null = null;
  try {
    const { response, data } = await fetchJsonWithRetry("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: ANILIST_QUERY, variables: { id } }),
      // AniList metadata is stable enough to cache for 30 minutes. Next.js
      // serves cached responses while revalidating them in the background.
      next: { revalidate: 1800 },
    }, 9000, 2);
    if (response.ok && data && typeof data === "object" && "data" in data) {
      const payload = data as { data?: { Media?: Anime | null } };
      anime = payload.data?.Media ?? null;
    }
  } catch {
    anime = null;
  }

  if (!anime) return <main className="shell"><SiteHeader active="discover" /><section className="glass detail-empty"><h1>Anime details unavailable</h1><p className="meta">We couldn’t load this title from the catalogue. Please try again shortly.</p><div className="actions"><Link className="btn primary" href="/browse">Browse anime</Link><Link className="btn" href="/">Home</Link></div></section></main>;

  const title = anime.title.english || anime.title.romaji;
  const start = formatDate(anime.startDate);
  const end = formatDate(anime.endDate);
  const cleanDescription = anime.description?.replace(/<[^>]*>/g, " ").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

  return (
    <main className="shell">
      <SiteHeader active="discover" />
      <section className="glass detail-panel">
        {anime.bannerImage && <div className="detail-banner" style={{ backgroundImage: `linear-gradient(0deg,#10121c,transparent),url(${anime.bannerImage})` }} />}
        <div className="detail-content">
          <Image src={anime.coverImage.extraLarge || anime.coverImage.large} alt={title} width={440} height={620} sizes="(max-width: 760px) 105px, 220px" quality={80} className="detail-poster" priority />
          <div className="detail-main">
            <div className="eyebrow">KUMORITV · ANIME GUIDE</div>
            <h1 className="detail-title">{title}</h1>
            {anime.title.native && <p className="detail-native-title">{anime.title.native}</p>}
            <div className="detail-scoreline">
              <span><Star size={14} /> {anime.averageScore ? (anime.averageScore / 10).toFixed(1) : "Not rated"}</span>
              <span>{readable(anime.format)}</span><span>{readable(anime.status)}</span>
            </div>
            <p className="detail-description">{cleanDescription || "No synopsis available for this title."}</p>
            <div className="detail-genres">{anime.genres.map((genre) => <Link className="genre" href={`/genres/${encodeURIComponent(genre.toLowerCase())}`} key={genre}>{genre}</Link>)}</div>
            <div className="detail-actions"><Link className="btn primary" href={`/watch/${anime.id}`}>Watch now</Link><WatchlistButton animeId={anime.id} /><FavoriteButton animeId={anime.id} />
            <PersonalRating animeId={anime.id} /></div>
            <div className="detail-stats">
              <div><CalendarDays size={16} /><span><b>{start || "TBA"}</b><small>Premiere{end ? ` · Ended ${end}` : ""}</small></span></div>
              <div><Clock3 size={16} /><span><b>{anime.duration ? `${anime.duration} min` : "Unknown"}</b><small>Per episode</small></span></div>
              <div><Users size={16} /><span><b>{anime.episodes ?? "TBA"}</b><small>Episodes</small></span></div>
              <div><Heart size={16} /><span><b>{anime.favourites?.toLocaleString() ?? "—"}</b><small>Favourites</small></span></div>
            </div>
          </div>
        </div>
        <div className="detail-information">
          <section className="detail-info-card"><h2>Series information</h2><dl>
            <div><dt>Format</dt><dd>{readable(anime.format)}</dd></div>
            <div><dt>Status</dt><dd>{readable(anime.status)}</dd></div>
            <div><dt>Season</dt><dd>{anime.season ? `${readable(anime.season)} ${anime.seasonYear ?? ""}` : "Not listed"}</dd></div>
            <div><dt>Source</dt><dd>{readable(anime.source)}</dd></div>
            <div><dt>Origin</dt><dd>{anime.countryOfOrigin || "Not listed"}</dd></div>
            <div><dt>Mean score</dt><dd>{anime.meanScore ? `${(anime.meanScore / 10).toFixed(1)} / 10` : "Not rated"}</dd></div>
            <div><dt>Popularity</dt><dd>{anime.popularity?.toLocaleString() ?? "Not listed"}</dd></div>
          </dl></section>
          <section className="detail-info-card"><h2>Studios</h2>
            {anime.studios.nodes.length ? <div className="detail-studio-list">{anime.studios.nodes.map((studio) => <span key={studio.id}>{studio.name}{studio.isAnimationStudio ? <small> Animation studio</small> : null}</span>)}</div> : <p className="meta">Studio information unavailable.</p>}
          </section>
          {anime.tags.length > 0 && <section className="detail-info-card detail-tags-card"><h2>Tags and themes</h2><div className="detail-tag-list">{anime.tags.filter((tag) => !tag.isMediaSpoiler && !tag.isGeneralSpoiler).sort((a, b) => b.rank - a.rank).slice(0, 18).map((tag) => <span key={tag.id}>{tag.name}</span>)}</div></section>}
          {anime.synonyms.length > 0 && <section className="detail-info-card"><h2>Also known as</h2><p className="detail-synonyms">{anime.synonyms.slice(0, 8).join(" · ")}</p></section>}
          {anime.externalLinks.length > 0 && <section className="detail-info-card"><h2>Official and reference links</h2><div className="detail-external-links">{anime.externalLinks.slice(0, 8).map((link) => <a href={link.url} key={link.id} target="_blank" rel="noopener noreferrer">{link.site}<ExternalLink size={12} /></a>)}</div></section>}
        </div>
      </section>
      {(() => {
        const recommendations = anime.recommendations.nodes
          .map((entry) => entry.mediaRecommendation)
          .filter((item): item is NonNullable<typeof item> => Boolean(item && item.id !== anime.id))
          .slice(0, 12);
        return recommendations.length > 0 ? (
          <section className="section detail-recommendations">
            <div className="section-head"><div><div className="eyebrow">MORE TO EXPLORE</div><h2>Recommended anime</h2><p className="sub">Titles suggested by AniList based on community recommendations.</p></div></div>
            <div className="detail-recommendation-grid">
              {recommendations.map((item) => <Link href={`/anime/${item.id}`} className="detail-recommendation-card" key={item.id}>
                <Image src={item.coverImage.extraLarge || item.coverImage.large} alt={item.title.english || item.title.romaji} width={240} height={340} />
                <div className="detail-recommendation-copy"><h3>{item.title.english || item.title.romaji}</h3><p>{item.averageScore ? `★ ${(item.averageScore / 10).toFixed(1)}` : "Not rated"} · {readable(item.format)}{item.seasonYear ? ` · ${item.seasonYear}` : ""}</p></div>
              </Link>)}
            </div>
          </section>
        ) : null;
      })()}
      <p className="meta detail-note">Catalogue metadata provided by AniList. Episode availability depends on provider coverage and regional rights.</p>
    </main>
  );
}
