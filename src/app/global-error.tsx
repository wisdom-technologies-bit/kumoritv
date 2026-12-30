"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Keep the error available to the browser console for production diagnostics.
    console.error("KumoriTV global application error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", background: "#0b0a12", color: "#f7f3fa", fontFamily: "Arial, sans-serif" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "24px", boxSizing: "border-box" }}>
          <section role="alert" style={{ width: "min(100%, 560px)", boxSizing: "border-box", padding: "clamp(26px, 6vw, 48px)", textAlign: "center", border: "1px solid rgba(255,255,255,.12)", borderRadius: "24px", background: "linear-gradient(145deg, rgba(38,30,49,.96), rgba(19,17,29,.98))", boxShadow: "0 24px 80px rgba(0,0,0,.38)" }}>
            <div aria-hidden="true" style={{ width: 54, height: 54, display: "grid", placeItems: "center", margin: "0 auto 22px", borderRadius: "18px", color: "#f0a9c9", background: "rgba(240,169,201,.12)", border: "1px solid rgba(240,169,201,.2)" }}>
              <AlertTriangle size={25} />
            </div>
            <p style={{ margin: "0 0 10px", color: "#e9a9c7", fontSize: 11, fontWeight: 700, letterSpacing: "2px" }}>KUMORITV · SYSTEM ERROR</p>
            <h1 style={{ margin: "0 0 13px", fontSize: "clamp(27px, 5vw, 38px)", letterSpacing: "-1px" }}>We hit an unexpected snag.</h1>
            <p style={{ maxWidth: 410, margin: "0 auto", color: "#c5bfce", fontSize: 14, lineHeight: 1.75 }}>The app couldn’t recover this page. Try loading it again, or return to KumoriTV and start fresh.</p>
            <div style={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 11, marginTop: 26 }}>
              <button type="button" onClick={reset} style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "12px 17px", border: "1px solid #e8a6c5", borderRadius: 12, background: "#e8a6c5", color: "#211522", fontWeight: 700, cursor: "pointer" }}>
                <RefreshCw size={15} /> Try again
              </button>
              <Link href="/" style={{ display: "inline-flex", alignItems: "center", padding: "12px 17px", border: "1px solid rgba(255,255,255,.18)", borderRadius: 12, color: "#f7f3fa", textDecoration: "none" }}>Back to home</Link>
            </div>
            {error.digest ? <p style={{ margin: "24px 0 0", color: "#827b8c", fontSize: 11 }}>Reference: {error.digest}</p> : null}
          </section>
        </main>
      </body>
    </html>
  );
}
