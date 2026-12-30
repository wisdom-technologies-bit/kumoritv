import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Tags } from "lucide-react";
import SiteHeader from "@/components/site-header";

type Anime = {
  id: number;
  title: { romaji: string; english?: string | null };
  coverImage: { large: string; extraLarge?: string };
  averageScore?: number | null;
  format?: string | null;
  seasonYear?: number | null;
};
const QUERY = `query($genre:[String]) {
  Page(page:1,perPage:30) {
    media(type:ANIME,isAdult:false,genre_in:$genre,sort:POPULARITY_DESC) {
      id title { romaji english }
      coverImage { large extraLarge }
      averageScore format seasonYear
    }
  }
}`;

export async function generateMetadata({ params }: { params: Promise<{ genre: string }> }) {
  const { genre } = await params;
  const name = decodeURIComponent(genre);
  return { title: `${name} Anime | KumoriTV`, description: `Discover popular ${name.toLowerCase()} anime on KumoriTV.` };
}

export default async function GenrePage({ params }: { params: Promise<{ genre: string }> }) {
  const { genre } = await params;
  const name = decodeURIComponent(genre);
  let items: Anime[] = [];
  let failed = false;
  try {
    const response = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: QUERY, variables: { genre: [name] } }),
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) failed = true;
    else {
      const result = await response.json();
      items = result.data?.Page?.media ?? [];
      if (result.errors?.length) failed = true;
    }
  } catch { failed = true; }

  return (
    <main className="shell">
      <SiteHeader active="explore" />
      <section className="genre-detail-hero glass">
        <Link href="/genres" className="genre-back"><ArrowLeft size={15} /> All genres</Link>
        <div className="eyebrow"><Tags size={14} style={{ display: "inline", verticalAlign: "middle" }} /> GENRE COLLECTION</div>
        <h1>{name} <span>anime.</span></h1>
        <p>Popular titles from the {name.toLowerCase()} collection, ready for your next watch.</p>
      </section>
      <section className="section genre-results" aria-labelledby="genre-results-heading">
        <div className="section-head"><div><h2 id="genre-results-heading">Popular {name} titles</h2><p className="sub">Sorted by community popularity</p></div></div>
        {items.length ? (
          <div className="genre-results-grid">
            {items.map((anime, index) => (
              <Link className="genre-results-card" href={`/anime/${anime.id}`} key={anime.id}>
                <div className="genre-results-poster-wrap">
                  <Image className="genre-results-poster" src={anime.coverImage.extraLarge || anime.coverImage.large} alt={anime.title.english || anime.title.romaji} width={360} height={510} />
                  <span className="genre-results-rank">#{index + 1}</span>
                </div>
                <h3>{anime.title.english || anime.title.romaji}</h3>
                <p>★ {anime.averageScore ? (anime.averageScore / 10).toFixed(1) : "—"} · {anime.format || "Anime"}{anime.seasonYear ? ` · ${anime.seasonYear}` : ""}</p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="genre-results-empty glass" role="status">
            <h3>{failed ? "This genre is temporarily unavailable." : "No titles found in this genre."}</h3>
            <p>{failed ? "The catalogue could not be reached. Please try again shortly." : "Try another genre to discover more anime."}</p>
            <Link href="/genres" className="btn primary">Browse all genres</Link>
          </div>
        )}
      </section>
    </main>
  );
}
