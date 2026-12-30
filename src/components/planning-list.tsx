"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Entry = { anilistId: number; status: string; created_at?: string };
type Anime = { id: number; title: { english?: string | null; romaji: string }; coverImage: { large: string; extraLarge: string }; episodes?: number | null; averageScore?: number | null; format?: string | null };

export default function PlanningList() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [anime, setAnime] = useState<Anime[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/watchlist?status=PLANNING", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load your planning list.");
      const rows = (data.items || []) as Entry[];
      setEntries(rows);
      if (!rows.length) { setAnime([]); return; }
      const ids = rows.map((row) => row.anilistId);
      const catalogue = await fetch("https://graphql.anilist.co", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:ANIME,isAdult:false){id title{english romaji} coverImage{large extraLarge} episodes averageScore format}}}", variables: { ids } })
      });
      if (!catalogue.ok) throw new Error("Your planning list loaded, but anime details are temporarily unavailable.");
      const result = await catalogue.json();
      setAnime((result.data?.Page?.media || []) as Anime[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load your planning list.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function remove(id: number) {
    setBusyId(id);
    try {
      const response = await fetch(`/api/watchlist?anilistId=${id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not remove anime.");
      setEntries((current) => current.filter((entry) => entry.anilistId !== id));
      setAnime((current) => current.filter((item) => item.id !== id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove anime.");
    } finally { setBusyId(null); }
  }

  return <section className="watchlist-page-section">
    <div className="section-head"><div><p className="eyebrow">YOUR LIBRARY</p><h1>Plan to watch</h1><p className="sub">Anime you have saved for later.</p></div><button className="btn" type="button" onClick={() => void load()} disabled={loading}>Refresh</button></div>
    <nav className="library-tabs" aria-label="Watchlist categories"><Link href="/watchlist">Currently watching</Link><Link href="/watchlist/completed">Completed</Link><span aria-current="page">Plan to watch</span></nav>
    {loading && <p className="empty" role="status">Loading your planning list…</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {!loading && !error && entries.length === 0 && <div className="glass watchlist-empty"><h2>Your plan-to-watch list is empty</h2><p className="sub">Save anime with the Planning status and they will appear here for later.</p><Link className="btn primary" href="/browse">Explore anime</Link></div>}
    <div className="watchlist-grid">{anime.map((item) => <article className="watchlist-card glass" key={item.id}>
      <Link href={`/anime/${item.id}`}><Image src={item.coverImage.extraLarge || item.coverImage.large} alt={item.title.english || item.title.romaji} width={360} height={510} className="watchlist-poster" /><h2>{item.title.english || item.title.romaji}</h2></Link>
      <p className="meta">{item.format || "Anime"}{item.episodes ? ` · ${item.episodes} episodes` : ""}{item.averageScore ? ` · ${(item.averageScore / 10).toFixed(1)}/10` : ""}</p>
      <div className="watchlist-card-actions"><Link className="btn primary" href={`/anime/${item.id}`}>View anime</Link><button className="btn" type="button" disabled={busyId === item.id} onClick={() => void remove(item.id)}>{busyId === item.id ? "Removing…" : "Remove"}</button></div>
    </article>)}</div>
  </section>;
}
