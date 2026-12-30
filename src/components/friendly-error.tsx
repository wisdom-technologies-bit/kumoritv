"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function FriendlyError({ title, message, reset }: { title?: string; message?: string; reset: () => void }) {
  return <main className="shell error-shell">
    <section className="glass friendly-error" role="alert">
      <div className="friendly-error-icon"><AlertTriangle size={23}/></div>
      <div className="eyebrow">A SMALL DETOUR</div>
      <h1>{title || "Something went off track."}</h1>
      <p>{message || "We couldn’t load this part of KumoriTV. Your place is still here — please try again."}</p>
      <div className="actions friendly-error-actions">
        <button className="btn primary" onClick={reset} type="button"><RefreshCw size={14} style={{display:"inline",verticalAlign:"middle",marginRight:7}}/> Try again</button>
        <Link className="btn" href="/">Back to home</Link>
      </div>
    </section>
  </main>;
}
