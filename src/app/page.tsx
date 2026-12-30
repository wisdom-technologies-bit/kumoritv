import Image from "next/image";
import Link from "next/link";
import { Search, Bell, Heart, Play, ArrowUpRight, Sparkles } from "lucide-react";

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
  const catalog = await getCatalog();
  const featured = catalog?.trending.media[0];
  return <main className="shell">
    <header className="topbar glass"><Link className="brand" href="/">kumori<i>tv.</i></Link>
      <nav className="nav"><Link href="/">Discover</Link><Link href="/browse?sort=trending">Trending</Link><Link href="/browse?season=current">Seasonal</Link><Link href="/browse">Explore</Link></nav>
      <form className="search" action="/browse"><Search size={16}/><input name="q" placeholder="Find your next anime…" aria-label="Search anime"/></form>
      <Link className="icon-btn" href="/login" aria-label="Sign in"><Bell size={18}/></Link><Link className="icon-btn" href="/login" aria-label="Your account"><Heart size={19}/></Link>
    </header>
    <section className="hero"><div className="hero-copy"><div className="eyebrow"><Sparkles size={13} style={{display:"inline",verticalAlign:"middle"}}/> YOUR NEXT WORLD AWAITS</div>
      <h1>{featured?.title.english || featured?.title.romaji || "Find your"}<br/><span style={{color:"var(--pink)"}}>kind of wonder.</span></h1>
      <p>{featured?.description?.replace(/<[^>]*>/g,"").slice(0,190) || "A little magic, a little mayhem, and stories that stay with you. Settle in and find the anime you didn't know you needed."}</p>
      <div className="actions"><Link className="btn primary" href={featured ? `/anime/${featured.id}` : "/browse"}><Play size={14} fill="currentColor" style={{display:"inline",verticalAlign:"middle"}}/> Explore anime</Link><Link className="btn" href="/browse">Browse collection <ArrowUpRight size={14} style={{display:"inline",verticalAlign:"middle"}}/></Link></div>
    </div></section>
    <AnimeRail title="In the conversation" subtitle="The shows everyone's talking about" items={catalog?.trending.media || []}/>
    <AnimeRail title="Popular right now" subtitle="Fan favourites worth your time" items={catalog?.popular.media || []}/>
    <AnimeRail title="This season" subtitle="Fresh episodes and new beginnings" items={catalog?.seasonal.media || []}/>
    <footer className="footer"><span>© {new Date().getFullYear()} KumoriTV. Made for the love of anime.</span><span>Discover responsibly · Support official releases</span></footer>
  </main>;
}