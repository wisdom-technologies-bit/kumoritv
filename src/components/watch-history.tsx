"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type Progress = { anilistId: number; episode: number; seconds: number; updatedAt: number | string };
type Anime = { id: number; title: { romaji: string; english?: string | null }; coverImage: { extraLarge: string; large: string }; episodes?: number | null; format?: string | null };

function timeLabel(value: number) {
  const seconds = Math.max(0, Math.floor(value));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
function dateLabel(value: number | string) {
  const date = typeof value === "number" ? new Date(value) : new Date(value);
  if (!Number.isFinite(date.getTime())) return "Recently watched";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function WatchHistory() {
  const [items, setItems] = useState<Progress[]>([]);
  const [anime, setAnime] = useState<Anime[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/watch-progress", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load watch history.");
      const rows = (data.items || []) as Progress[];
      setItems(rows);
      if (!rows.length) { setAnime([]); return; }
      const ids = rows.map((row) => Number(row.anilistId)).filter((id) => Number.isSafeInteger(id) && id > 0);
      const catalogue = await fetch("https://graphql.anilist.co", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ query: "query($ids:[Int]){Page(page:1,perPage:50){media(id_in:$ids,type:ANIME,isAdult:false){id title{romaji english} coverImage{extraLarge large} episodes format}}}", variables: { ids } }),
        signal: AbortSignal.timeout(10000),
      });
      if (!catalogue.ok) throw new Error("History loaded, but anime details are temporarily unavailable.");
      const result = await catalogue.json();
      setAnime((result.data?.Page?.media || []) as Anime[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load watch history.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const rows = useMemo(() => {
    const byId = new Map(anime.map((item) => [item.id, item]));
    return items.map((progress) => ({ progress, anime: byId.get(Number(progress.anilistId)) }))
      .filter((item): item is { progress: Progress; anime: Anime } => Boolean(item.anime))
      .filter(({ anime: item }) => (item.title.english || item.title.romaji).toLowerCase().includes(query.trim().toLowerCase()));
  }, [items, anime, query]);

  async function remove(id?: number) {
    const message = id ? "Remove this anime from your history?" : "Clear your entire watch history?";
    if (!window.confirm(message)) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(id ? `/api/watch-progress?anilistId=${id}` : "/api/watch-progress", { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update watch history.");
      if (id) {
        setItems((current) => current.filter((item) => item.anilistId !== id));
        setAnime((current) => current.filter((item) => item.id !== id));
      } else { setItems([]); setAnime([]); }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update watch history.");
    } finally { setBusy(false); }
  }

  return <section className="watch-history-page">
    <div className="section-head"><div><p className="eyebrow">YOUR ACTIVITY</p><h1>Recently watched</h1><p className="sub">Your latest playback activity, with quick ways to resume or clean up your history.</p></div><button className="btn" type="button" onClick={() => void load()} disabled={loading || busy}>Refresh</button></div>
    <div className="history-toolbar"><label><span>Search history</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search anime titles…" /></label><button className="btn history-clear" type="button" onClick={() => void remove()} disabled={busy || items.length === 0}>Clear history</button></div>
    {error && <p className="error" role="alert">{error}</p>}
    {loading && <p className="empty" role="status">Loading your watch history…</p>}
    {!loading && !error && items.length === 0 && <div className="glass watchlist-empty"><h2>No watch history yet</h2><p className="sub">Anime you play will appear here automatically.</p><Link className="btn primary" href="/browse">Explore anime</Link></div>}
    {!loading && !error && items.length > 0 && rows.length === 0 && <p className="empty">No history matches that search.</p>}
    <div className="history-grid">{rows.map(({ progress, anime: item }) => {
      const title = item.title.english || item.title.romaji;
      return <article className="glass history-card" key={item.id}>
        <Link href={`/watch/${item.id}`} className="history-poster"><Image src={item.coverImage.extraLarge || item.coverImage.large} alt="" width={240} height={340}/></Link>
        <div className="history-card-copy"><p className="eyebrow">EPISODE {progress.episode}</p><h2><Link href={`/watch/${item.id}`}>{title}</Link></h2><p className="meta">{item.format || "Anime"}{item.episodes ? ` · ${item.episodes} episodes` : ""}</p><p className="meta">Last played {dateLabel(progress.updatedAt)}</p><p className="meta">Saved position {timeLabel(Number(progress.seconds))}</p><div className="history-actions"><Link className="btn primary" href={`/watch/${item.id}`}>Resume</Link><button className="btn" type="button" onClick={() => void remove(item.id)} disabled={busy}>Remove</button></div></div>
      </article>;
    })}</div>
  </section>;
}
