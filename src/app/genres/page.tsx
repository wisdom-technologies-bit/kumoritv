import Link from "next/link";
import { ArrowUpRight, Tags } from "lucide-react";
import SiteHeader from "@/components/site-header";

const genres = ["Action","Adventure","Comedy","Drama","Ecchi","Fantasy","Hentai","Horror","Mahou Shoujo","Mecha","Music","Mystery","Psychological","Romance","Sci-Fi","Slice of Life","Sports","Supernatural","Thriller"];

export const metadata = {
  title: "Browse Anime by Genre | KumoriTV",
  description: "Explore anime by genre and discover stories that match your mood.",
};

export default function GenresPage() {
  return (
    <main className="shell">
      <SiteHeader active="explore" />
      <section className="genre-hub-hero glass">
        <div className="eyebrow"><Tags size={14} style={{ display: "inline", verticalAlign: "middle" }} /> FIND YOUR KIND OF STORY</div>
        <h1>Explore by <span>genre.</span></h1>
        <p>From high-stakes adventures to quiet everyday moments, pick a genre and find something worth watching.</p>
      </section>
      <section className="section genre-hub-section" aria-labelledby="genre-list-heading">
        <div className="section-head"><div><h2 id="genre-list-heading">Choose a genre</h2><p className="sub">Browse the anime catalogue by theme</p></div></div>
        <div className="genre-hub-grid">
          {genres.map((genre, index) => (
            <Link className="genre-hub-card glass" href={`/genres/${encodeURIComponent(genre)}`} key={genre}>
              <span className="genre-hub-number">{String(index + 1).padStart(2, "0")}</span>
              <strong>{genre}</strong>
              <ArrowUpRight size={17} />
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
