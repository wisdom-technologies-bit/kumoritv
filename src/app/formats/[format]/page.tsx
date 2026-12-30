import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Clapperboard } from "lucide-react";
import SiteHeader from "@/components/site-header";
import { notFound } from "next/navigation";

const formats = [{"slug":"tv","label":"TV Series","api":"TV","description":"Long-form stories and weekly adventures."},{"slug":"movie","label":"Movies","api":"MOVIE","description":"Feature-length anime, from cinematic classics to new releases."},{"slug":"ova","label":"OVA","api":"OVA","description":"Original video animations and special side stories."},{"slug":"special","label":"Specials","api":"SPECIAL","description":"Extra episodes, bonus stories and one-off releases."}];
type Anime = { id:number; title:{romaji:string;english?:string|null}; coverImage:{large:string;extraLarge?:string}; averageScore?:number|null; seasonYear?:number|null; episodes?:number|null; };
const QUERY = `query($formats:[MediaFormat]) {
  Page(page:1,perPage:30) {
    media(type:ANIME,isAdult:false,format_in:$formats,sort:POPULARITY_DESC) {
      id title { romaji english } coverImage { large extraLarge }
      averageScore seasonYear episodes
    }
  }
}`;
export async function generateMetadata({params}:{params:Promise<{format:string}>}) {
  const {format}=await params; const item=formats.find((entry)=>entry.slug===format.toLowerCase());
  return {title:item?`${item.label} Anime | KumoriTV`:"Anime Formats | KumoriTV",description:item?item.description:"Browse anime by format."};
}
export default async function FormatPage({params}:{params:Promise<{format:string}>}) {
  const {format}=await params; const selected=formats.find((entry)=>entry.slug===format.toLowerCase());
  if(!selected) notFound();
  let items:Anime[]=[]; let failed=false;
  try {
    const response=await fetch("https://graphql.anilist.co",{method:"POST",headers:{"content-type":"application/json",accept:"application/json"},body:JSON.stringify({query:QUERY,variables:{formats:[selected.api]}}),next:{revalidate:600},signal:AbortSignal.timeout(10000)});
    if(!response.ok) failed=true;
    else {const result=await response.json();items=result.data?.Page?.media??[];if(result.errors?.length)failed=true;}
  } catch {failed=true;}
  return <main className="shell">
    <SiteHeader active="formats"/>
    <section className="format-detail-hero glass">
      <Link href="/formats" className="format-back"><ArrowLeft size={15}/> All formats</Link>
      <div className="eyebrow"><Clapperboard size={14} style={{display:"inline",verticalAlign:"middle"}}/> ANIME FORMAT</div>
      <h1>{selected.label}<span>.</span></h1><p>{selected.description} Discover popular picks from the catalogue.</p>
    </section>
    <section className="section format-results" aria-labelledby="format-results-heading">
      <div className="section-head"><div><h2 id="format-results-heading">Popular {selected.label.toLowerCase()}</h2><p className="sub">Sorted by community popularity</p></div></div>
      {items.length?<div className="format-results-grid">{items.map((anime,index)=><Link className="format-results-card" href={`/anime/${anime.id}`} key={anime.id}>
        <div className="format-results-poster-wrap"><Image className="format-results-poster" src={anime.coverImage.extraLarge||anime.coverImage.large} alt={anime.title.english||anime.title.romaji} width={360} height={510}/><span className="format-results-rank">#{index+1}</span></div>
        <h3>{anime.title.english||anime.title.romaji}</h3><p>★ {anime.averageScore?(anime.averageScore/10).toFixed(1):"—"} · {anime.episodes?`${anime.episodes} eps`:"Episode count TBA"}{anime.seasonYear?` · ${anime.seasonYear}`:""}</p>
      </Link>)}</div>:<div className="format-results-empty glass" role="status"><h3>{failed?"This catalogue is temporarily unavailable.":"No titles found in this format."}</h3><p>{failed?"Please try again shortly.":"Try another format to discover more anime."}</p><Link href="/formats" className="btn primary">Browse formats</Link></div>}
    </section>
  </main>;
}
