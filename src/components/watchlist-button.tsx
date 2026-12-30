"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart, LoaderCircle } from "lucide-react";
import { useToast } from "@/components/toast-provider";

type Props = { animeId: number };
type Item = { anilistId: number; status: string };

export default function WatchlistButton({ animeId }: Props) {\n  const toast = useToast();
  const [saved, setSaved] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/watchlist", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          if (active) setSignedOut(true);
          return null;
        }
        if (!response.ok) throw new Error("Could not check your watchlist.");
        return response.json() as Promise<{ items: Item[] }>;
      })
      .then((data) => {
        if (active && data) setSaved(data.items.some((item) => item.anilistId === animeId));
      })
      .catch(() => { if (active) { setMessage("Watchlist status unavailable."); toast("Watchlist status could not be checked.", "error"); } })
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [animeId, toast]);

  async function toggle() {
    setBusy(true);
    setMessage("");
    try {
      const response = saved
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
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Could not update your watchlist.");
      }
      setSaved(!saved);\n      toast(saved ? "Removed from your watchlist." : "Added to your watchlist.", "success");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Could not update your watchlist.";\n      setMessage(errorMessage);\n      toast(errorMessage, "error");
    } finally {
      setBusy(false);
    }
  }

  if (signedOut) {
    return <div style={{ marginTop: 18 }}>
      <Link className="btn" href="/login">Sign in to save to watchlist</Link>
    </div>;
  }

  return <div style={{ marginTop: 18 }}>
    <button className={saved ? "btn primary" : "btn"} type="button" onClick={toggle} disabled={checking || busy}>
      {checking || busy ? <LoaderCircle size={14} className="spin" style={{ display: "inline", verticalAlign: "middle" }} /> : <Heart size={14} fill={saved ? "currentColor" : "none"} style={{ display: "inline", verticalAlign: "middle" }} />}
      {" "}{checking ? "Checking…" : saved ? "In your watchlist · Remove" : "Add to watchlist"}
    </button>
    {message && <p className="watch-message" role="status">{message}</p>}
  </div>;
}
