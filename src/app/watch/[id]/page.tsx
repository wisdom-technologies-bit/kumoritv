import Image from "next/image";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import EpisodeBrowser from "@/components/episode-browser";

type WatchAnime = {
  id: number;
  title: { romaji: string; english?: string | null };
  coverImage: { extraLarge: string; large: string };
  bannerImage?: string | null;
  format?: string | null;
  episodes?: number | null;
};

const QUERY = `query($id:Int){Media(id:$id,type:ANIME,isAdult:false){id title{romaji english} coverImage{extraLarge large} bannerImage format episodes}}`;

export default async function WatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!/^\\d+$/.test(rawId) || !Number.isSafeInteger(id) || id < 1) {
    return <main className="shell"><SiteHeader active="discover"/><section className="glass detail-empty"><h1>Anime not found</h1><p className="meta">That watch link is not valid.</p><Link className="btn primary" href="/browse">Explore anime</Link></section></main>;
  }

  let anime: WatchAnime | null = null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch("https://graphql.anilist.co", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ query: QUERY, variables: { id } }),
        signal: controller.signal,
        next: { revalidate: 900 },
      });
      if (response.ok) anime = (await response.json()).data?.Media ?? null;
    } finally { clearTimeout(timeout); }
  } catch { anime = null; }

  if (!anime) return <main className="shell"><SiteHeader active="discover"/><section className="glass detail-empty"><h1>Watch page unavailable</h1><p className="meta">We could not load this anime right now.</p><div className="actions"><Link className="btn primary" href={`/anime/${id}`}>Anime details</Link><Link className="btn" href="/browse">Browse</Link></div></section></main>;

  const title = anime.title.english || anime.title.romaji;
  return <main className="shell watch-route">
    <SiteHeader active="discover"/>
    <section className="watch-route-heading glass">
      {anime.bannerImage ? <div className="watch-route-banner" style={{backgroundImage:`linear-gradient(90deg,#090b12ed,#090b1260),url(${anime.bannerImage})`}}/> : null}
      <div className="watch-route-title">
        <Image src={anime.coverImage.extraLarge || anime.coverImage.large} alt={title} width={92} height={130}/>
        <div><p className="eyebrow">NOW PLAYING ON KUMORITV</p><h1>{title}</h1><p className="sub">{anime.format || "Anime"}{anime.episodes ? ` · ${anime.episodes} episodes` : ""}</p><Link href={`/anime/${anime.id}`} className="watch-back-link">← Anime details</Link></div>
      </div>
    </section>
    <EpisodeBrowser animeId={anime.id}/>
  </main>;
}
