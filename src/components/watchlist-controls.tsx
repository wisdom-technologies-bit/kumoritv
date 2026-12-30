"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";

type Anime = { id: number; title: { english?: string | null; romaji: string }; coverImage: { large: string; extraLarge: string }; episodes?: number | null; averageScore?: number | null; format?: string | null };
type Entry = { anilistId: number; status: string; created_at?: string };

export default function WatchlistControls({ anime, entries, onRemove, actionLabel }: { anime: Anime[]; entries: Entry[]; onRemove: (id: number) => void; actionLabel: string }) {
  const [query, setQuery] = useState("");
  const [format, setFormat] = useState("ALL");
  const [sort, setSort] = useState("RECENT");
  const [minimumScore, setMinimumScore] = useState("0");
  const dates = useMemo(() => new Map(entries.map((entry) => [entry.anilistId, entry.created_at || ""])), [entries]);
  const formats = useMemo(() => Array.from(new Set(anime.map((item) => item.format).filter((value): value is string => Boolean(value)))).sort(), [anime]);
  const visible = useMemo(() => anime.filter((item) => {
    const title = item.title.english || item.title.romaji;
    return title.toLowerCase().includes(query.trim().toLowerCase())
      && (format === "ALL" || item.format === format)
      && (Number(item.averageScore || 0) >= Number(minimumScore) * 10);
  }).sort((a, b) => {
    if (sort === "TITLE") return (a.title.english || a.title.romaji).localeCompare(b.title.english || b.title.romaji);
    if (sort === "SCORE") return (b.averageScore || 0) - (a.averageScore || 0);
    return (dates.get(b.id) || "").localeCompare(dates.get(a.id) || "");
  }), [anime, query, format, sort, minimumScore, dates]);

  return <div className="watchlist-browser">
    <div className="watchlist-filters" aria-label="Filter and sort your watchlist">
      <label className="watchlist-search"><span>Search titles</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find anime…" /></label>
      <label><span>Format</span><select value={format} onChange={(event) => setFormat(event.target.value)}><option value="ALL">All formats</option>{formats.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
      <label><span>Minimum score</span><select value={minimumScore} onChange={(event) => setMinimumScore(event.target.value)}><option value="0">Any score</option><option value="5">5+</option><option value="6">6+</option><option value="7">7+</option><option value="8">8+</option><option value="9">9+</option></select></label>
      <label><span>Sort by</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="RECENT">Recently added</option><option value="TITLE">Title A–Z</option><option value="SCORE">Highest score</option></select></label>
    </div>
    <p className="watchlist-result-count" aria-live="polite">Showing {visible.length} of {anime.length} titles</p>
    {visible.length ? <div className="watchlist-grid">{visible.map((item) => <article className="watchlist-card glass" key={item.id}>
      <Link href={`/anime/${item.id}`}><Image src={item.coverImage.extraLarge || item.coverImage.large} alt={item.title.english || item.title.romaji} width={360} height={510} className="watchlist-poster" /><h2>{item.title.english || item.title.romaji}</h2></Link>
      <p className="meta">{item.format || "Anime"}{item.episodes ? ` · ${item.episodes} episodes` : ""}{item.averageScore ? ` · ${(item.averageScore / 10).toFixed(1)}/10` : ""}</p>
      <div className="watchlist-card-actions"><Link className="btn primary" href={`/anime/${item.id}`}>{actionLabel}</Link><button className="btn" type="button" onClick={() => onRemove(item.id)}>Remove</button></div>
    </article>)}</div> : <div className="glass watchlist-empty"><h2>No matching anime</h2><p className="sub">Try changing your search or filters.</p><button className="btn" type="button" onClick={() => { setQuery(""); setFormat("ALL"); setMinimumScore("0"); setSort("RECENT"); }}>Clear filters</button></div>}
  </div>;
}
