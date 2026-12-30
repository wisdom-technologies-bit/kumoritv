"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart, LoaderCircle } from "lucide-react";
import { useToast } from "@/components/toast-provider";

export default function FavoriteButton({ animeId }: { animeId: number }) {
  const toast = useToast();
  const [saved, setSaved] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/favorites?anilistId=${animeId}`, { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) { if (active) setSignedOut(true); return null; }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not check favourites.");
        return data;
      })
      .then((data) => { if (active && data) setSaved(Boolean(data.item)); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Favourites unavailable."); })
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [animeId]);

  async function toggle() {
    if (busy || checking) return;
    setBusy(true); setError("");
    try {
      const response = await (saved
        ? fetch(`/api/favorites?anilistId=${animeId}`, { method: "DELETE" })
        : fetch("/api/favorites", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ anilistId: animeId }) }));
      if (response.status === 401) { setSignedOut(true); return; }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update favourites.");
      setSaved(!saved);
      toast(saved ? (data.removed === false ? "Already removed from favourites." : "Removed from favourites.") : "Added to favourites.", "success");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not update favourites.";
      setError(message); toast(message, "error");
    } finally { setBusy(false); }
  }

  if (signedOut) return <div className="watchlist-action"><Link className="btn" href={`/login?callbackUrl=${encodeURIComponent(`/anime/${animeId}`)}`}>Sign in to favourite</Link></div>;
  return <div className="watchlist-action">
    <button className={saved ? "btn primary" : "btn"} type="button" onClick={toggle} disabled={checking || busy}>
      {checking || busy ? <LoaderCircle size={14} className="spin" /> : <Heart size={14} fill={saved ? "currentColor" : "none"} />}
      {" "}{checking ? "Checking…" : busy ? "Updating…" : saved ? "Favourited · Remove" : "Add to favourites"}
    </button>
    {error && <p className="watch-message" role="status">{error}</p>}
  </div>;
}
