import Link from "next/link";
import { ArrowUpRight, Clapperboard } from "lucide-react";
import SiteHeader from "@/components/site-header";

const formats = [{"slug":"tv","label":"TV Series","api":"TV","description":"Long-form stories and weekly adventures."},{"slug":"movie","label":"Movies","api":"MOVIE","description":"Feature-length anime, from cinematic classics to new releases."},{"slug":"ova","label":"OVA","api":"OVA","description":"Original video animations and special side stories."},{"slug":"special","label":"Specials","api":"SPECIAL","description":"Extra episodes, bonus stories and one-off releases."}];
export const metadata = { title: "Browse Anime Formats | KumoriTV", description: "Discover anime TV series, movies, OVAs and specials." };

export default function FormatsPage() {
  return <main className="shell">
    <SiteHeader active="formats" />
    <section className="format-hub-hero glass">
      <div className="eyebrow"><Clapperboard size={14} style={{display:"inline",verticalAlign:"middle"}}/> PICK YOUR WATCHING FORMAT</div>
      <h1>Stories in every <span>format.</span></h1>
      <p>Settle in for a full series, enjoy a movie night, or find something extra with OVAs and specials.</p>
    </section>
    <section className="section format-hub-section" aria-labelledby="format-heading">
      <div className="section-head"><div><h2 id="format-heading">Browse formats</h2><p className="sub">Choose how you want to watch</p></div></div>
      <div className="format-hub-grid">
        {formats.map((format,index)=><Link className="format-hub-card glass" href={`/formats/${format.slug}`} key={format.slug}>
          <span className="format-hub-number">0{index+1}</span><strong>{format.label}</strong><p>{format.description}</p><span className="format-hub-explore">Explore titles <ArrowUpRight size={15}/></span>
        </Link>)}
      </div>
    </section>
  </main>;
}
