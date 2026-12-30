"use client";

import { useCallback, useEffect, useState } from "react";

type SessionItem = { id: string; expires: string; current: boolean };

export function SessionManager() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [ready, setReady] = useState(false);
  const [databaseSessions, setDatabaseSessions] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setReady(false);
    try {
      const response = await fetch("/api/profile/sessions", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load sessions.");
      setSessions(data.sessions ?? []);
      setDatabaseSessions(data.databaseSessions === true);
      setMessage(data.message || "");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load sessions.");
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function revoke(payload: { sessionId?: string; others?: boolean }) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/profile/sessions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not revoke sessions.");
      setMessage(payload.others ? `Signed out of ${data.revoked} other session(s).` : "Session revoked.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not revoke sessions.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="session-manager">
      {!ready && <p className="settings-help" role="status">Loading active sessions…</p>}
      {ready && !databaseSessions && <p className="settings-help" role="status">{message}</p>}
      {ready && databaseSessions && sessions.length === 0 && <p className="settings-help">No active database sessions were found.</p>}
      {sessions.map((session) => (
        <div className="session-row" key={session.id}>
          <div>
            <strong>{session.current ? "This device · Current session" : "Other signed-in session"}</strong>
            <p className="settings-help">Expires {new Date(session.expires).toLocaleString()}</p>
          </div>
          {session.current
            ? <span className="session-current">Current</span>
            : <button className="btn session-revoke" type="button" disabled={busy} onClick={() => void revoke({ sessionId: session.id })}>Revoke</button>}
        </div>
      ))}
      {ready && databaseSessions && sessions.some((session) => !session.current) && (
        <button className="btn session-revoke-all" type="button" disabled={busy} onClick={() => void revoke({ others: true })}>
          {busy ? "Working…" : "Sign out all other sessions"}
        </button>
      )}
      {message && databaseSessions && <p className="settings-help" role="status">{message}</p>}
      {ready && databaseSessions && <button className="btn session-refresh" type="button" disabled={busy} onClick={() => void load()}>Refresh sessions</button>}
    </div>
  );
}
