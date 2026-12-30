"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Star, LoaderCircle, X } from "lucide-react";
import { useToast } from "@/components/toast-provider";

export default function PersonalRating({ animeId }: { animeId: number }) {
  const toast = useToast();
  const [rating, setRating] = useState<number | null>(null);
  const [draft, setDraft] = useState<number | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/ratings?anilistId=${animeId}`, { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) { if (active) setSignedOut(true); return null; }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load your rating.");
        return data;
      })
      .then((data) => { if (active && data) { setRating(data.item?.rating ?? null); setDraft(data.item?.rating ?? null); } })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Rating unavailable."); })
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [animeId]);

  async function save(value: number | null) {
    if (busy || checking) return;
    setBusy(true); setError("");
    try {
      const response = await (value === null
        ? fetch(`/api/ratings?anilistId=${animeId}`, { method: "DELETE" })
        : fetch("/api/ratings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ anilistId: animeId, rating: value }) }));
      if (response.status === 401) { setSignedOut(true); return; }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update your rating.");
      setRating(value); setDraft(value);
      toast(value === null ? "Personal rating removed." : `You rated this anime ${value}/10.`, "success");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not update your rating.";
      setError(message); toast(message, "error");
    } finally { setBusy(false); }
  }

  return <section className="personal-rating" aria-label="Your personal rating">
    <div className="personal-rating-heading"><strong>Your rating</strong><span>{rating === null ? "Not rated" : `${rating}/10`}</span></div>
    {signedOut ? <Link className="btn" href={`/login?callbackUrl=${encodeURIComponent(`/anime/${animeId}`)}`}>Sign in to rate</Link> : <>
      <div className="rating-options" role="group" aria-label="Choose a rating from 1 to 10">
        {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => <button key={value} type="button" aria-label={`Rate ${value} out of 10`} aria-pressed={draft === value} disabled={checking || busy} className={draft !== null && value <= draft ? "rating-star selected" : "rating-star"} onClick={() => { setDraft(value); void save(value); }}><Star size={17} fill={draft !== null && value <= draft ? "currentColor" : "none"} /></button>)}
      </div>
      {checking && <span className="rating-status"><LoaderCircle size={13} className="spin" /> Loading rating…</span>}
      {busy && <span className="rating-status">Saving…</span>}
      {rating !== null && <button className="rating-clear" type="button" disabled={busy || checking} onClick={() => { setDraft(null); void save(null); }}><X size={13} /> Clear rating</button>}
    </>}
    {error && <p className="error" role="alert">{error}</p>}
  </section>;
}
