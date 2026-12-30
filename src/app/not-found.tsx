import Link from "next/link";
import { Compass, Home, Search } from "lucide-react";

export default function NotFound() {
  return <main className="shell not-found-shell">
    <section className="glass not-found-panel">
      <div className="not-found-orbit" aria-hidden="true"><span>404</span></div>
      <div className="eyebrow">LOST IN THE ANIME MULTIVERSE?</div>
      <h1>This page wandered off.</h1>
      <p>The link may be outdated, or the page may have moved. Let’s get you back to something good.</p>
      <div className="actions not-found-actions">
        <Link className="btn primary" href="/"><Home size={15}/> Go home</Link>
        <Link className="btn" href="/browse"><Search size={15}/> Explore anime</Link>
      </div>
      <Link className="not-found-back" href="/browse"><Compass size={13}/> Browse the catalogue</Link>
    </section>
  </main>;
}
