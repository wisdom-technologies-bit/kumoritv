"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart, LoaderCircle } from "lucide-react";
import { useToast } from "@/components/toast-provider";

type Props = { animeId: number };
type Item = { anilistId: number; status: string } | null;

export default function WatchlistButton({ animeId }: Props) {
  const toast = useToast();
  const [item, setItem] = useState<Item>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    setChecking(true);
    fetch(`/api/watchlist?anilistId=${animeId}`, { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          if (active) setSignedOut(true);
          return null;
        }
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          throw new Error(result.error || "Could not check your watchlist.");
        }
        return response.json() as Promise<{ item: Item }>;
      })
      .then((data) => {
        if (active && data) {
          setItem(data.item);
          setSignedOut(false);
          setMessage("");
        }
      })
      .catch((error) => {
        if (active) {
          const detail = error instanceof Error ? error.message : "Watchlist status unavailable.";
          setMessage(detail);
        }
      })
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [animeId]);

  async function toggle() {
    if (busy || checking) return;
    setBusy(true);
    setMessage("");
    try {
      const response = item
        ? await fetch(`/api/watchlist?anilistId=${animeId}`, { method: "DELETE" })
        : await fetch("/api/watchlist", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ anilistId: animeId, status: "PLANNING" })
          });
      if (response.status === 401) {
        setSignedOut(true);
        return;
      }
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not update your watchlist.");
      if (item) {
        setItem(null);
        toast(result.removed === false ? "This anime was already removed." : "Removed from your watchlist.", result.removed === false ? "info" : "success");
      } else {
        setItem(result.item ?? { anilistId: animeId, status: "PLANNING" });
        toast("Added to your watchlist.", "success");
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Could not update your watchlist.";
      setMessage(detail);
      toast(detail, "error");
    } finally {
      setBusy(false);
    }
  }

  if (signedOut) {
    return <div className="watchlist-action" style={{ marginTop: 18 }}>
      <Link className="btn" href={`/login?callbackUrl=${encodeURIComponent(`/anime/${animeId}`)}`}>Sign in to save to watchlist</Link>
    </div>;
  }

  return <div className="watchlist-action" style={{ marginTop: 18 }}>
    <button className={item ? "btn primary" : "btn"} type="button" onClick={toggle} disabled={checking || busy}>
      {checking || busy
        ? <LoaderCircle size={14} className="spin" style={{ display: "inline", verticalAlign: "middle" }} />
        : <Heart size={14} fill={item ? "currentColor" : "none"} style={{ display: "inline", verticalAlign: "middle" }} />}
      {" "}{checking ? "Checking…" : busy ? "Updating…" : item ? "In your watchlist · Remove" : "Add to watchlist"}
    </button>
    {message && <p className="watch-message" role="status">{message}</p>}
  </div>;
}
