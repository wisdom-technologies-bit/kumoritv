"use client";

import { useState } from "react";

type SyncResult = { success?: boolean; synced?: number; failed?: number; message?: string; error?: string };

export default function AniListSync() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(null);

  async function sync() {
    setBusy(true); setResult(null);
    try {
      const response = await fetch("/api/anilist/sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ direction: "push" })
      });
      const data = await response.json() as SyncResult;
      if (!response.ok) throw new Error(data.error || "AniList synchronization failed.");
      setResult(data);
    } catch (error) {
      setResult({ error: error instanceof Error ? error.message : "AniList synchronization failed." });
    } finally { setBusy(false); }
  }

  return <div className="anilist-sync">
    <p className="settings-help">Send your KumoriTV watchlist statuses to the AniList account you used to sign in. Existing AniList entries are updated to match KumoriTV; this does not import AniList-only entries.</p>
    <button className="btn primary" type="button" onClick={() => void sync()} disabled={busy}>
      {busy ? "Synchronizing…" : "Sync watchlist to AniList"}
    </button>
    {result?.error && <p className="settings-alert error" role="alert">{result.error}</p>}
    {result?.message && <p className={result.failed ? "settings-alert error" : "settings-alert success"} role="status">{result.message} {typeof result.synced === "number" ? `(${result.synced} synced, ${result.failed || 0} failed)` : ""}</p>}
  </div>;
}
