import Image from "next/image";
import Link from "next/link";
import { Play, ArrowUpRight, Sparkles } from "lucide-react";
import SiteHeader from "@/components/site-header";
import ContinueWatching from "@/components/continue-watching";
import RecommendedAnime from "@/components/recommended-anime";
import RecentlyViewedAnime from "@/components/recently-viewed-anime";
import { auth } from "@/auth";
import { Pool } from "@neondatabase/serverless";

const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL }) : null;

type Anime = {
  id: number;
  title: { romaji: string; english?: string | null };
  coverImage: { large: string; extraLarge?: string; color?: string | null };
  averageScore?: number | null;
  episodes?: number | null;
  seasonYear?: number | null;
  format?: string | null;
  description?: string | null;
};
type Catalog = { trending: { media: Anime[] }; popular: { media: Anime[] }; seasonal: { media: Anime[] } };

async function getCatalog(): Promise<Catalog | null> {
  const now = new Date();
  const month = now.getUTCMonth() + 1;
  const season = month <= 3 ? "WINTER" : month <= 6 ? "SPRING" : month <= 9 ? "SUMMER" : "FALL";
  try {
    const query = `query($season:MediaSeason,$year:Int){trending:Page(page:1,perPage:12){media(sort:TRENDING_DESC,type:ANIME,isAdult:false){id title{romaji english} description(asHtml:false) coverImage{extraLarge large color} averageScore episodes format seasonYear}} popular:Page(page:1,perPage:12){media(sort:POPULARITY_DESC,type:ANIME,isAdult:false){id title{romaji english} description(asHtml:false) coverImage{extraLarge large color} averageScore episodes format seasonYear}} seasonal:Page(page:1,perPage:12){media(sort:POPULARITY_DESC,type:ANIME,season:$season,seasonYear:$year,isAdult:false){id title{romaji english} description(asHtml:false) coverImage{extraLarge large color} averageScore episodes format seasonYear}}}`;
    const response = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query, variables: { season, year: now.getUTCFullYear() } }),
      next: { revalidate: 900 }
    });
    if (!response.ok) return null;
    const result = await response.json();
    return result.data as Catalog;
  } catch { return null; }
}

function AnimeRail({ title, subtitle, items }: { title: string; subtitle: string; items: Anime[] }) {
  return <section className="section"><div className="section-head"><div><h2>{title}</h2><div className="sub">{subtitle}</div></div></div>
    {items.length ? <div className="rail">{items.map((anime) => <Link className="anime" href={`/anime/${anime.id}`} key={anime.id}>
      <Image className="poster" src={anime.coverImage.extraLarge || anime.coverImage.large} alt={anime.title.english || anime.title.romaji} width={320} height={450} />
      <h3>{anime.title.english || anime.title.romaji}</h3><div className="meta">★ {anime.averageScore ? (anime.averageScore / 10).toFixed(1) : "—"} · {anime.format || "Anime"}{anime.seasonYear ? ` · ${anime.seasonYear}` : ""}</div>
    </Link>)}</div> : <p className="error">The catalogue is resting. Please refresh in a moment.</p>}
  </section>;
}

export default async function HomePage() {
  const [catalog, session] = await Promise.all([getCatalog(), auth()]);
  const userId = session?.user?.id;
  let libraryCount = 0;
  if (pool && userId) {
    try {
      const result = await pool.query('SELECT COUNT(*)::int AS count FROM watchlist WHERE "userId" = $1', [userId]);
      libraryCount = Number(result.rows[0]?.count ?? 0);
    } catch { libraryCount = 0; }
  }
  const featured = catalog?.trending.media[0];
  return <main className="shell">
    <SiteHeader active="discover" />
    <section className="hero"><div className="hero-copy"><div className="eyebrow"><Sparkles size={13} style={{display:"inline",verticalAlign:"middle"}}/> {userId ? `WELCOME BACK${session?.user?.name ? `, ${session.user.name.split(" ")[0].toUpperCase()}` : ""}` : "YOUR NEXT WORLD AWAITS"}</div>
      <h1>{featured?.title.english || featured?.title.romaji || "Find your"}<br/><span style={{color:"var(--pink)"}}>kind of wonder.</span></h1>
      <p>{userId ? (libraryCount ? `Your anime journey is waiting. You have ${libraryCount} ${libraryCount === 1 ? "title" : "titles"} in your library — pick up where you left off or discover something new.` : "Welcome to your personal anime corner. Start building your library and discover your next favourite story.") : (featured?.description?.replace(/<[^>]*>/g,"").slice(0,190) || "A little magic, a little mayhem, and stories that stay with you. Settle in and find the anime you didn't know you needed.")}</p>
      <div className="actions">{userId ? <Link className="btn primary" href="/watchlist">Your library ({libraryCount})</Link> : null}<Link className={`btn ${userId ? "" : "primary"}`} href={featured ? `/anime/${featured.id}` : "/browse"}><Play size={14} fill="currentColor" style={{display:"inline",verticalAlign:"middle"}}/> Explore anime</Link><Link className="btn" href="/browse">Browse collection <ArrowUpRight size={14} style={{display:"inline",verticalAlign:"middle"}}/></Link></div>
    </div></section>
    <ContinueWatching />
    <RecommendedAnime />
    <RecentlyViewedAnime />
    <AnimeRail title="In the conversation" subtitle="The shows everyone's talking about" items={catalog?.trending.media || []}/>
    <AnimeRail title="Popular right now" subtitle="Fan favourites worth your time" items={catalog?.popular.media || []}/>
    <AnimeRail title="This season" subtitle="Fresh episodes and new beginnings" items={catalog?.seasonal.media || []}/>
  </main>;
}